import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/modelForm'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { AdjustmentsSchema } from '@shared/zod/services/ids.dto'
import { schemaFields } from '@/lib/modelSchema'
import { adjustmentModel } from '../models'
import { recordToggle } from './toggle'
import { useIdsServiceStore } from './service'

export interface Adjustment {
  id: string
  enabled: boolean
  sid: string
  /** As the firewall labels it, e.g. "Drop". */
  action: string
  /** The rule's message; empty when the rule is not installed. */
  message: string
}

export const adjustmentName = (form: ModelValues) => String(form.sid ?? '')

/**
 * The rule adjustments (SettingsController `*_policy_rule`): changes to single
 * rules, by their SID, made here or from the rules and alerts. Each change
 * waits for an apply.
 */
export const useIdsAdjustmentsStore = defineStore('services/ids/adjustments', () => {
  const service = useIdsServiceStore()

  const list = listSlice<Adjustment>({
    loadFailed: msg('services.intrusion_detection.adjustments.errors.load'),
    async fetch() {
      const { rows } = AdjustmentsSchema.parse(await postSearch('/ids/settings/search_policy_rule'))
      return rows.map((row) => ({
        id: row.uuid,
        enabled: row.enabled === '1',
        sid: row.sid,
        action: String(row['%action'] ?? row.action),
        message: row.msg ?? '',
      }))
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(adjustmentModel),
    verify: modelCheck({ module: 'ids', controller: 'settings', path: 'rules.rule' }),
    node: 'rule',
    get: (id) =>
      id
        ? getJson('/ids/settings/get_policy_rule/{uuid}', { uuid: id })
        : getJson('/ids/settings/get_policy_rule'),
    set: (id, body) =>
      id
        ? postJson('/ids/settings/set_policy_rule/{uuid}', body, { uuid: id })
        : postJson('/ids/settings/add_policy_rule', body),
    errors: {
      load: msg('services.intrusion_detection.adjustments.errors.load_one'),
      save: msg('services.intrusion_detection.adjustments.errors.save'),
      rejected: msg('services.intrusion_detection.adjustments.errors.rejected'),
    },
    apply: service.apply,
    notify: {
      created: 'services.intrusion_detection.adjustments.notify.created',
      saved: 'services.intrusion_detection.adjustments.notify.saved',
    },
    describe: adjustmentName,
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.intrusion_detection.adjustments.errors.remove', { name }),
    done: (_, name) => msg('services.intrusion_detection.adjustments.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/ids/settings/del_policy_rule/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await list.load()
    },
  })

  const toggle = recordToggle({
    path: '/ids/settings/toggle_policy_rule/{uuid}/{enabled}',
    enable: 'services.intrusion_detection.adjustments.errors.enable',
    disable: 'services.intrusion_detection.adjustments.errors.disable',
    apply: service.apply,
    reload: () => list.load(),
  })

  return { list, editor, removal, toggle }
})
