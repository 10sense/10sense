import { defineStore } from 'pinia'
import { FirewallFilterNptRuleItem } from '@shared/api/generated/rules/firewall'
import { schemaFields } from '@/lib/model/schema'
import { ruleListSlices } from '../../ruleList/ruleListSlices'
import { nptModel } from '../models'

/** NPTv6 (NptController): rules that translate one IPv6 prefix into another. */
export const useNptStore = defineStore('firewall/nat/npt', () =>
  ruleListSlices({
    endpoint: 'npt',
    path: 'npt.rule',
    fields: schemaFields(nptModel),
    rules: FirewallFilterNptRuleItem,
    apply: { id: 'apply:npt', applied: 'firewall.nat.npt.applied' },
    exportName: 'npt.csv',
  })
)
