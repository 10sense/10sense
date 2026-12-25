import { defineStore } from 'pinia'
import { FirewallFilterOnetooneRuleItem } from '@shared/api/generated/rules/firewall'
import { schemaFields } from '@/lib/model/schema'
import { ruleListSlices } from '../../ruleList/ruleListSlices'
import { oneToOneModel } from '../models'

/** One-to-One NAT (OneToOneController): rules that map one network onto another. */
export const useOneToOneStore = defineStore('firewall/nat/oneToOne', () =>
  ruleListSlices({
    endpoint: 'one_to_one',
    path: 'onetoone.rule',
    fields: schemaFields(oneToOneModel),
    rules: FirewallFilterOnetooneRuleItem,
    apply: { id: 'apply:one_to_one', applied: 'firewall.nat.one_to_one.applied' },
    exportName: 'one_to_one.csv',
  })
)
