import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/modelForm'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { PoliciesSchema } from '@shared/zod/services/ids.dto'
import { schemaFields } from '@/lib/modelSchema'
import { policyModel } from '../models'
import { recordToggle } from './toggle'
import { useIdsServiceStore } from './service'

export interface Policy {
  id: string
  enabled: boolean
  description: string
  /** Lower comes first. */
  prio: number
  /** The rulesets' file names, as the firewall lists them; empty for all. */
  rulesets: string
  /** The configured actions it applies to, as the firewall labels them; empty for any. */
  action: string
  /** What it sets, e.g. "Drop". */
  newAction: string
}

export const policyName = (form: ModelValues) => String(form.description ?? '')

/**
 * The policies (SettingsController `*_policy`), which change the action of the
 * rules they match: each change waits for an apply.
 */
export const useIdsPoliciesStore = defineStore('services/ids/policies', () => {
  const service = useIdsServiceStore()

  const list = listSlice<Policy>({
    loadFailed: msg('services.intrusion_detection.policies.errors.load'),
    async fetch() {
      const { rows } = PoliciesSchema.parse(await postSearch('/ids/settings/search_policy'))
      return rows
        .map((row) => ({
          id: row.uuid,
          enabled: row.enabled === '1',
          description: row.description,
          prio: Number(row.prio),
          rulesets: String(row['%rulesets'] ?? row.rulesets),
          action: String(row['%action'] ?? row.action),
          newAction: String(row['%new_action'] ?? row.new_action),
        }))
        .sort((a, b) => a.prio - b.prio)
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(policyModel),
    verify: modelCheck({ module: 'ids', controller: 'settings', path: 'policies.policy' }),
    node: 'policy',
    get: (id) =>
      id
        ? getJson('/ids/settings/get_policy/{uuid}', { uuid: id })
        : getJson('/ids/settings/get_policy'),
    set: (id, body) =>
      id
        ? postJson('/ids/settings/set_policy/{uuid}', body, { uuid: id })
        : postJson('/ids/settings/add_policy', body),
    errors: {
      load: msg('services.intrusion_detection.policies.errors.load_one'),
      save: msg('services.intrusion_detection.policies.errors.save'),
      rejected: msg('services.intrusion_detection.policies.errors.rejected'),
    },
    apply: service.apply,
    notify: {
      created: 'services.intrusion_detection.policies.notify.created',
      saved: 'services.intrusion_detection.policies.notify.saved',
    },
    describe: policyName,
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.intrusion_detection.policies.errors.remove', { name }),
    done: (_, name) => msg('services.intrusion_detection.policies.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/ids/settings/del_policy/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await list.load()
    },
  })

  const toggle = recordToggle({
    path: '/ids/settings/toggle_policy/{uuid}/{enabled}',
    enable: 'services.intrusion_detection.policies.errors.enable',
    disable: 'services.intrusion_detection.policies.errors.disable',
    apply: service.apply,
    reload: () => list.load(),
  })

  return { list, editor, removal, toggle }
})
