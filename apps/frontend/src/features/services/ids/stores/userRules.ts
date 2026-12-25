import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices, toggleSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/model/wire'
import { IDSIDSUserDefinedRulesRuleItem } from '@shared/api/generated/rules/ids'
import { msg } from '@shared/i18n/message'
import { UserRulesSchema } from '@shared/zod/services/ids.dto'
import { schemaFields } from '@/lib/model/schema'
import { userRuleModel } from '../models'
import { useIdsServiceStore } from './service'

export interface UserRule {
  id: string
  enabled: boolean
  description: string
  /** As the firewall labels it, e.g. "Drop". */
  action: string
  /** Empty for any. */
  source: string
  destination: string
}

export const userRuleName = (form: ModelValues) => String(form.description ?? '')

/** The user defined rules (SettingsController `*_user_rule`): each change waits for an apply. */
export const useIdsUserRulesStore = defineStore('services/ids/user-rules', () => {
  const { apply } = useIdsServiceStore()
  const { list, editor, removal, reload } = recordSlices<UserRule>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.intrusion_detection.user_rules.errors.load'),
      async fetch() {
        const { rows } = UserRulesSchema.parse(await postSearch('/ids/settings/search_user_rule'))
        return rows.map((row) => ({
          id: row.uuid,
          enabled: row.enabled === '1',
          description: row.description,
          action: String(row['%action'] ?? row.action),
          source: row.source ?? '',
          destination: row.destination ?? '',
        }))
      },
    },
    editor: {
      fields: schemaFields(userRuleModel),
      verify: modelCheck({ module: 'ids', controller: 'settings', path: 'userDefinedRules.rule' }),
      rules: IDSIDSUserDefinedRulesRuleItem,
      node: 'rule',
      get: (id) =>
        id
          ? getJson('/ids/settings/get_user_rule/{uuid}', { uuid: id })
          : getJson('/ids/settings/get_user_rule'),
      set: (id, body) =>
        id
          ? postJson('/ids/settings/set_user_rule/{uuid}', body, { uuid: id })
          : postJson('/ids/settings/add_user_rule', body),
      errors: {
        load: msg('services.intrusion_detection.user_rules.errors.load_one'),
        save: msg('services.intrusion_detection.user_rules.errors.save'),
        rejected: msg('services.intrusion_detection.user_rules.errors.rejected'),
      },
      notify: {
        created: 'services.intrusion_detection.user_rules.notify.created',
        saved: 'services.intrusion_detection.user_rules.notify.saved',
      },
      describe: userRuleName,
    },
    remove: (uuid) => postJson('/ids/settings/del_user_rule/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.intrusion_detection.user_rules.errors.remove', { name }),
    removed: (name) => msg('services.intrusion_detection.user_rules.notify.removed', { name }),
  })

  const toggle = toggleSlice({
    apply,
    post: (uuid, enabled) =>
      postJson(
        '/ids/settings/toggle_user_rule/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      ),
    failed: {
      enable: (name) => msg('services.intrusion_detection.user_rules.errors.enable', { name }),
      disable: (name) => msg('services.intrusion_detection.user_rules.errors.disable', { name }),
    },
    reload,
  })

  return { list, editor, removal, toggle }
})
