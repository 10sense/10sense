import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { BlocklistPoliciesSchema, QuerySearchSchema } from '@shared/zod/reporting/unbound.dto'
import { domainName } from './unboundOverview'

export interface DnsQuery {
  id: string
  /** In milliseconds. */
  time: number
  client: string
  family: string
  type: string
  domain: string
  action: string
  source: string
  returnCode: string
  /** In milliseconds. */
  resolveTime: number | null
  ttl: number | null
  dnssec: string
  /** The blocklist with its category. */
  blocklist: string
  policy: string
  /** The id of the blocklist policy that matched, or ''. */
  policyId: string
  /** How upstream rates it: see the schema. */
  status: number
}

export interface BlocklistPolicy {
  id: string
  name: string
  sourceNets: string[]
  allowed: string[]
  blocked: string[]
}

const families: Record<string, string> = { ip4: 'IPv4', ip6: 'IPv6' }
const listOf = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

/**
 * What a policy can do about a query's domain: what it does not do already.
 *
 * Upstream also takes the blocklist that matched for one of the policy's, but
 * compares its name with their ids, which never matches (upstream bug).
 */
export function policyAction(query: DnsQuery, policy: BlocklistPolicy): 'allow' | 'block' {
  const isBlocked = policy.blocked.includes(query.domain)
  if (query.action !== 'Block') return isBlocked ? 'allow' : 'block'
  if (policy.allowed.includes(query.domain)) return 'block'
  return isBlocked || query.policyId === policy.id ? 'allow' : 'block'
}

/** The last 1000 DNS queries, and the blocklist policies (OPNsense\Unbound\Api\OverviewController). */
export const useUnboundQueriesStore = defineStore('reporting/unbound/queries', () => {
  const isLoaded = ref(false)

  const list = listSlice<DnsQuery>({
    loadFailed: msg('reporting.unbound.errors.load_details'),
    async fetch() {
      // Without paging it answers with all of them.
      const { rows } = QuerySearchSchema.parse(await getJson('/unbound/overview/search_queries'))
      isLoaded.value = true
      const seen = new Map<string, number>()
      return (
        rows
          // Oldest first, so that newer ones leave the ids as they are.
          .reverse()
          .map((row): DnsQuery => {
            // Upstream gives them no id.
            const key = [row.time, row.client, row.type, row.domain].join(' ')
            const count = (seen.get(key) ?? 0) + 1
            seen.set(key, count)
            return {
              id: `${key} ${count}`,
              time: row.time * 1000,
              client: row.client,
              family: families[row.family] ?? row.family,
              type: row.type,
              domain: domainName(row.domain),
              action: row.action,
              source: row.source,
              returnCode: row.rcode,
              resolveTime: row.resolve_time_ms ?? null,
              ttl: row.ttl ?? null,
              dnssec: row.dnssec_status,
              blocklist: [row.blocklist, row.category].filter(Boolean).join(' - '),
              policy: row.policy,
              policyId: row.uuid,
              status: row.status,
            }
          })
          .reverse()
      )
    },
  })

  /** Those that are enabled. */
  const policies = dataSlice<BlocklistPolicy[]>({
    loadFailed: msg('reporting.unbound.errors.load_policies'),
    async fetch() {
      const all = BlocklistPoliciesSchema.parse(await getJson('/unbound/overview/get_policies'))
      return Object.entries(all)
        .filter(([, { enabled }]) => enabled === '1')
        .map(([id, policy]) => ({
          id,
          name: policy.description || id,
          sourceNets: listOf(policy.source_nets),
          allowed: listOf(policy.allowlists),
          blocked: listOf(policy.blocklists),
        }))
    },
  })

  const setDomain = actionSlice<
    [domain: string, policy: BlocklistPolicy, action: 'allow' | 'block']
  >({
    failed: (domain, policy, action) =>
      action === 'allow'
        ? msg('reporting.unbound.quick_action.allow_failed', { domain, policy: policy.name })
        : msg('reporting.unbound.quick_action.block_failed', { domain, policy: policy.name }),
    done: (domain, policy, action) =>
      action === 'allow'
        ? msg('reporting.unbound.quick_action.allow_done', { domain, policy: policy.name })
        : msg('reporting.unbound.quick_action.block_done', { domain, policy: policy.name }),
    key: (_, policy) => policy.id,
    async run(domain, policy, action) {
      const response = await postJson(
        '/unbound/settings/update_blocklist',
        { domain, uuid: policy.id, type: action === 'allow' ? 'allowlists' : 'blocklists' },
        undefined,
        { timeout: 60_000 }
      )
      const { status } = StatusResultSchema.parse(response)
      await policies.load()
      if (status !== 'OK') return []
    },
  })

  return { list, isLoaded, policies, setDomain }
})
