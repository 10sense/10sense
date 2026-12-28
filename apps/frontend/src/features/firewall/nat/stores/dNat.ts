import { defineStore } from 'pinia'
import { FirewallDNatRuleItem } from '@shared/api/generated/rules/firewall'
import { schemaFields } from '@/lib/model/schema'
import { ruleListSlices } from '../../ruleList/ruleListSlices'
import { dNatSource } from '../../ruleList/sources'
import { dnatModel } from '../models'

/**
 * Destination NAT (DNatController): port forwards, which redirect inbound
 * traffic to an internal host. Listed with the firewall's own (anti-lockout).
 */
export const useDNatStore = defineStore('firewall/nat/dNat', () =>
  ruleListSlices({
    endpoint: 'd_nat',
    path: 'rule',
    fields: schemaFields(dnatModel),
    rules: FirewallDNatRuleItem,
    apply: dNatSource,
    descriptionKey: 'descr',
    exportName: 'd_nat.csv',
  })
)
