import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/modelForm'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { UserRulesSchema } from '@shared/zod/services/ids.dto'
import { schemaFields } from '@/lib/modelSchema'
import { userRuleModel } from '../models'
import { recordToggle } from './toggle'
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
  const service = useIdsServiceStore()

  const list = listSlice<UserRule>({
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
  })

  const editor = modelEditorSlice({
    fields: schemaFields(userRuleModel),
    verify: modelCheck({ module: 'ids', controller: 'settings', path: 'userDefinedRules.rule' }),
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
    apply: service.apply,
    notify: {
      created: 'services.intrusion_detection.user_rules.notify.created',
      saved: 'services.intrusion_detection.user_rules.notify.saved',
    },
    describe: userRuleName,
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.intrusion_detection.user_rules.errors.remove', { name }),
    done: (_, name) => msg('services.intrusion_detection.user_rules.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/ids/settings/del_user_rule/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await list.load()
    },
  })

  const toggle = recordToggle({
    path: '/ids/settings/toggle_user_rule/{uuid}/{enabled}',
    enable: 'services.intrusion_detection.user_rules.errors.enable',
    disable: 'services.intrusion_detection.user_rules.errors.disable',
    apply: service.apply,
    reload: () => list.load(),
  })

  return { list, editor, removal, toggle }
})
