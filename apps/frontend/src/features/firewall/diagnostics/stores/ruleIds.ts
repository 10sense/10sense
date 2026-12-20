import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { RuleIdsSchema } from '@shared/zod/firewall/pfDiagnostics.dto'

export interface RuleId {
  /** The rule's pf label. */
  id: string
  descr: string
}

/** The running rules, by label: what States and Sessions filter by. */
export const useRuleIdsStore = defineStore('firewall/diagnostics/ruleIds', () => {
  const rules = dataSlice<RuleId[]>({
    loadFailed: msg('firewall.diagnostics.rule_filter.error'),
    fetch: async () =>
      RuleIdsSchema.parse(await getJson('/diagnostics/firewall/list_rule_ids')).items.map(
        ({ id, descr }) => ({ id, descr })
      ),
  })
  return { rules }
})
