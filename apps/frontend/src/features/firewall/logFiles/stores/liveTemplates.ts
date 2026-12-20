import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, text, type Message } from '@shared/i18n/message'
import { fieldErrors, SaveResultSchema } from '@shared/zod/common.dto'
import { LvtemplateSearchSchema } from '@shared/zod/firewall/lvtemplate.dto'
import { postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { fromTemplate, type LiveFilter, type TemplateBody } from '../liveFilter'

/** A saved set of Live View filters. */
export interface LiveTemplate {
  id: string
  name: string
  filters: LiveFilter[]
  /** Match any of the filters, rather than all. */
  any: boolean
  /** The texts of its filters that are none of ours: left out, and kept on update. */
  unread: string[]
}

/** Why the firewall did not save a template, after the sentence for the failure. */
function rejection(answer: unknown): Message[] | null {
  const result = SaveResultSchema.parse(answer)
  if (result.result === 'saved') return null
  return Object.values(fieldErrors(result, 'template')).map(text)
}

/**
 * Upstream's filter templates of the Live View (LvtemplateController), sorted
 * by name as the firewall lists them. A change is live once saved.
 */
export const useLiveTemplatesStore = defineStore('firewall/logFiles/liveTemplates', () => {
  const list = listSlice<LiveTemplate>({
    loadFailed: msg('firewall.log_files.live.templates.errors.load'),
    async fetch() {
      const { rows } = LvtemplateSearchSchema.parse(
        await postSearch('/diagnostics/lvtemplate/search_item')
      )
      return rows.map((row) => ({
        id: row.uuid,
        name: row.name,
        any: row.or === '1',
        ...fromTemplate(row.filters),
      }))
    },
  })

  /** The template the last `add` created, to choose it. */
  const added = ref<string | null>(null)

  const add = actionSlice<[name: string, body: TemplateBody]>({
    failed: (name) => msg('firewall.log_files.live.templates.errors.add', { name }),
    done: (name) => msg('firewall.log_files.live.templates.notify.added', { name }),
    async run(name, body) {
      const answer = await postJson('/diagnostics/lvtemplate/add_item', {
        template: { name, ...body },
      })
      const reasons = rejection(answer)
      if (reasons) return reasons
      const { uuid } = SaveResultSchema.parse(answer)
      added.value = typeof uuid === 'string' ? uuid : null
      await list.load()
    },
  })

  const update = actionSlice<[template: LiveTemplate, body: TemplateBody]>({
    failed: ({ name }) => msg('firewall.log_files.live.templates.errors.update', { name }),
    done: ({ name }) => msg('firewall.log_files.live.templates.notify.updated', { name }),
    async run({ id, name }, body) {
      const reasons = rejection(
        await postJson(
          '/diagnostics/lvtemplate/set_item/{uuid}',
          { template: { name, ...body } },
          { uuid: id }
        )
      )
      if (reasons) return reasons
      await list.load()
    },
  })

  const removal = actionSlice<[template: LiveTemplate]>({
    failed: ({ name }) => msg('firewall.log_files.live.templates.errors.remove', { name }),
    done: ({ name }) => msg('firewall.log_files.live.templates.notify.removed', { name }),
    async run({ id }) {
      const { result } = SaveResultSchema.parse(
        await postJson('/diagnostics/lvtemplate/del_item/{uuid}', {}, { uuid: id })
      )
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, added, add, update, removal }
})
