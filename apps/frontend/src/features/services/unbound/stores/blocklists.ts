import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { BlocklistSearchSchema, type BlocklistSearchRow } from '@shared/zod/services/unbound.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { blocklistModel } from '../models'
import { useUnboundServiceStore } from './service'

export interface Blocklist {
  id: string
  enabled: boolean
  /** The names of the lists it uses. */
  types: string
  sourceNets: string[]
  description: string
}

function toBlocklist(row: BlocklistSearchRow): Blocklist {
  const { uuid: id, description } = row
  return {
    id,
    enabled: row.enabled === '1',
    types: row['%type'] ?? row.type,
    sourceNets: row.source_nets.split(',').filter(Boolean),
    description,
  }
}

const name = (form: ModelValues) => String(form.description ?? '')

/** Blocklist policies (SettingsController, `*Dnsbl`); they apply with `service/dnsbl`. */
export const useUnboundBlocklistsStore = defineStore('services/unbound/blocklists', () => {
  const service = useUnboundServiceStore()

  const list = listSlice<Blocklist>({
    loadFailed: msg('services.unbound.blocklists.errors.load'),
    async fetch() {
      const { rows } = BlocklistSearchSchema.parse(
        await postSearch('/unbound/settings/search_dnsbl')
      )
      return rows.map(toBlocklist)
    },
  })

  async function changed() {
    service.blocklists.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(blocklistModel),
    node: 'blocklist',
    get: (id) =>
      id
        ? getJson('/unbound/settings/get_dnsbl/{uuid}', { uuid: id })
        : getJson('/unbound/settings/get_dnsbl'),
    set: (id, body) =>
      id
        ? postJson('/unbound/settings/set_dnsbl/{uuid}', body, { uuid: id })
        : postJson('/unbound/settings/add_dnsbl', body),
    verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'dnsbl.blocklist' }),
    errors: {
      load: msg('services.unbound.blocklists.errors.load_one'),
      save: msg('services.unbound.blocklists.errors.save'),
      rejected: msg('services.unbound.blocklists.errors.rejected'),
    },
    notify: {
      created: 'services.unbound.blocklists.notify.created',
      saved: 'services.unbound.blocklists.notify.saved',
    },
    describe: name,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.unbound.blocklists.errors.remove', { name }),
    done: (_, name) => msg('services.unbound.blocklists.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/unbound/settings/del_dnsbl/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
