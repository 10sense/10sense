import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices, toggleSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/model/wire'
import { IDSIDSRulesRuleItem } from '@shared/api/generated/rules/ids'
import { msg } from '@shared/i18n/message'
import { AdjustmentsSchema } from '@shared/zod/services/ids.dto'
import { schemaFields } from '@/lib/model/schema'
import { adjustmentModel } from '../models'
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
  const { apply } = useIdsServiceStore()
  const { list, editor, removal, reload } = recordSlices<Adjustment>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.intrusion_detection.adjustments.errors.load'),
      async fetch() {
        const { rows } = AdjustmentsSchema.parse(
          await postSearch('/ids/settings/search_policy_rule')
        )
        return rows.map((row) => ({
          id: row.uuid,
          enabled: row.enabled === '1',
          sid: row.sid,
          action: String(row['%action'] ?? row.action),
          message: row.msg ?? '',
        }))
      },
    },
    editor: {
      fields: schemaFields(adjustmentModel),
      verify: modelCheck({ module: 'ids', controller: 'settings', path: 'rules.rule' }),
      rules: IDSIDSRulesRuleItem,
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
      notify: {
        created: 'services.intrusion_detection.adjustments.notify.created',
        saved: 'services.intrusion_detection.adjustments.notify.saved',
      },
      describe: adjustmentName,
    },
    remove: (uuid) => postJson('/ids/settings/del_policy_rule/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.intrusion_detection.adjustments.errors.remove', { name }),
    removed: (name) => msg('services.intrusion_detection.adjustments.notify.removed', { name }),
  })

  const toggle = toggleSlice({
    apply,
    post: (uuid, enabled) =>
      postJson(
        '/ids/settings/toggle_policy_rule/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      ),
    failed: {
      enable: (name) => msg('services.intrusion_detection.adjustments.errors.enable', { name }),
      disable: (name) => msg('services.intrusion_detection.adjustments.errors.disable', { name }),
    },
    reload,
  })

  return { list, editor, removal, toggle }
})
