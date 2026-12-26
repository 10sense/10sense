import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { UnboundUnboundAliasesAliasItem } from '@shared/api/generated/rules/unbound'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { aliasModel } from '../models'
import { useUnboundOverridesStore } from './overrides'
import { useUnboundServiceStore } from './service'

const name = (form: ModelValues) =>
  [form.hostname, form.domain].filter((part) => typeof part === 'string' && part).join('.')

/**
 * Aliases of host overrides, one at a time (SettingsController, `*HostAlias`).
 * They are listed with their overrides, so a change reloads that list.
 */
export const useUnboundAliasesStore = defineStore('services/unbound/aliases', () => {
  const overrides = useUnboundOverridesStore()
  const service = useUnboundServiceStore()

  /** The override a new alias starts on, as upstream's "Add alias" on an override's row. */
  const newFor = ref<string | null>(null)

  const editor = modelEditorSlice({
    fields: schemaFields(aliasModel),
    node: 'alias',
    get: (id) =>
      id
        ? getJson('/unbound/settings/get_host_alias/{uuid}', { uuid: id })
        : // The firewall selects the override given as `host`.
          getJson(
            '/unbound/settings/get_host_alias',
            undefined,
            newFor.value ? { host: newFor.value } : undefined
          ),
    set: (id, body) =>
      id
        ? postJson('/unbound/settings/set_host_alias/{uuid}', body, { uuid: id })
        : postJson('/unbound/settings/add_host_alias', body),
    // An alias of the override it was added on can be saved as it opens. The
    // firewall has already selected the override in what `get` returned.
    seed: (form) => (newFor.value !== null ? form : undefined),
    verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'aliases.alias' }),
    rules: UnboundUnboundAliasesAliasItem,
    errors: {
      load: msg('services.unbound.aliases.errors.load_one'),
      save: msg('services.unbound.aliases.errors.save'),
      rejected: msg('services.unbound.aliases.errors.rejected'),
    },
    apply: service.apply,
    notify: {
      created: 'services.unbound.aliases.notify.created',
      saved: 'services.unbound.aliases.notify.saved',
    },
    describe: name,
    onSaved: () => overrides.list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.unbound.aliases.errors.remove', { name }),
    done: (_, name) => msg('services.unbound.aliases.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/unbound/settings/del_host_alias/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await overrides.list.load()
    },
  })

  return { newFor, editor, removal }
})
