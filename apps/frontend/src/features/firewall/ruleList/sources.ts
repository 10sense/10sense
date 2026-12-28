import type { ParseKeys } from 'i18next'
import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { StatusResultSchema } from '@shared/zod/common.dto'
import type { RuleEndpoint } from './ruleListSlices'

/** The source of a page of rules. Apply reloads the whole filter. */
function ruleListSource(endpoint: RuleEndpoint, applied: ParseKeys, labelKey?: ParseKeys): Source {
  return {
    id: `apply:${endpoint}`,
    labelKey,
    applied,
    // `filter reload` answers as configd does, "OK\n" (FilterBaseController
    // `apply`): the apply's own "ok" once trimmed, else what the firewall said.
    async run() {
      const { status } = StatusResultSchema.parse(
        await postJson(`/firewall/${endpoint}/apply`, {}, undefined, {
          timeout: RECONFIGURE_TIMEOUT,
        })
      )
      return { status: status.trim().toLowerCase() === 'ok' ? 'ok' : status.trim() }
    },
  }
}

export const filterRulesSource = ruleListSource('filter', 'firewall.rules.applied')

export const sourceNatSource = ruleListSource(
  'source_nat',
  'firewall.nat.source_nat.applied',
  'firewall.nat.tabs.source_nat'
)

export const dNatSource = ruleListSource(
  'd_nat',
  'firewall.nat.d_nat.applied',
  'firewall.nat.tabs.d_nat'
)

export const oneToOneSource = ruleListSource(
  'one_to_one',
  'firewall.nat.one_to_one.applied',
  'firewall.nat.tabs.one_to_one'
)

export const nptSource = ruleListSource('npt', 'firewall.nat.npt.applied', 'firewall.nat.tabs.npt')
