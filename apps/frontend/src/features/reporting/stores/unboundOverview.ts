import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  ClientCountsSchema,
  QueryCountsSchema,
  QueryTotalsSchema,
  UnboundStatsEnabledSchema,
} from '@shared/zod/reporting/unbound.dto'

/** Time spans of the charts, in hours. */
export type UnboundSpan = '24' | '12' | '1'

export interface QueryCounts {
  /** In milliseconds. */
  times: number[]
  total: number[]
  blocked: number[]
}

export interface ClientCounts {
  times: number[]
  /** The busiest first. `address` is '' for all the others together. */
  clients: { address: string; name: string; values: number[] }[]
}

export interface DomainCount {
  domain: string
  total: number
  percentage: number
}

export interface QueryTotals {
  total: number
  resolved: { total: number; percentage: number }
  blocked: { total: number; percentage: number }
  blocklistSize: number
  /** When counting started, in milliseconds. */
  since: number
  passedDomains: DomainCount[]
  blockedDomains: DomainCount[]
}

/** How many clients have a line of their own. */
const MAX_CLIENTS = 10

/** Domains end in a dot here. */
export const domainName = (domain: string) => domain.replace(/(.)\.$/, '$1')

/** Entries by time in seconds, as milliseconds and in order. */
const byTime = <T>(counts: Record<string, T>): [time: number, value: T][] =>
  Object.entries(counts)
    .map(([time, value]): [number, T] => [Number(time) * 1000, value])
    .sort(([a], [b]) => a - b)

export function clientCounts(response: unknown): ClientCounts {
  const entries = byTime(ClientCountsSchema.parse(response))
  const totals = new Map<string, { name: string; total: number }>()
  for (const [, clients] of entries) {
    for (const [address, { count, hostname }] of Object.entries(clients)) {
      const known = totals.get(address)
      totals.set(address, {
        name: known?.name || hostname,
        total: (known?.total ?? 0) + count,
      })
    }
  }
  const ranked = [...totals].sort(([, a], [, b]) => b.total - a.total)
  const shown = ranked.slice(0, MAX_CLIENTS).map(([address, { name }]) => ({
    address,
    name: name || address,
    values: entries.map(([, clients]) => clients[address]?.count ?? 0),
  }))
  const rest = ranked.slice(MAX_CLIENTS)
  if (rest.length) {
    shown.push({
      address: '',
      name: '',
      values: entries.map(([, clients]) =>
        rest.reduce((sum, [address]) => sum + (clients[address]?.count ?? 0), 0)
      ),
    })
  }
  return { times: entries.map(([time]) => time), clients: shown }
}

/** Statistics of DNS queries (OPNsense\Unbound\Api\OverviewController). */
export const useUnboundOverviewStore = defineStore('reporting/unbound/overview', () => {
  /** Whether the firewall keeps them. */
  const enabled = dataSlice<boolean>({
    loadFailed: msg('reporting.unbound.errors.load'),
    async fetch() {
      const response = await getJson('/unbound/overview/is_enabled')
      return UnboundStatsEnabledSchema.parse(response).enabled === '1'
    },
  })

  const queries = dataSlice<QueryCounts, [span: UnboundSpan]>({
    loadFailed: msg('reporting.unbound.errors.load_queries'),
    async fetch(span) {
      const entries = byTime(
        QueryCountsSchema.parse(
          await getJson('/unbound/overview/rolling/{timeperiod}', { timeperiod: span })
        )
      )
      return {
        times: entries.map(([time]) => time),
        total: entries.map(([, { total }]) => total),
        blocked: entries.map(([, { blocked }]) => blocked),
      }
    },
  })

  const clients = dataSlice<ClientCounts, [span: UnboundSpan]>({
    loadFailed: msg('reporting.unbound.errors.load_clients'),
    async fetch(span) {
      return clientCounts(
        await getJson('/unbound/overview/rolling/{timeperiod}/{clients}', {
          timeperiod: span,
          clients: '1',
        })
      )
    },
  })

  const totals = dataSlice<QueryTotals, [domains: string]>({
    loadFailed: msg('reporting.unbound.errors.load_totals'),
    async fetch(maximum) {
      const data = QueryTotalsSchema.parse(
        await getJson('/unbound/overview/totals/{maximum}', { maximum })
      )
      if (!data) throw new Error('No statistics')
      const domains = (top: typeof data.top): DomainCount[] =>
        Object.entries(top).map(([domain, { total, pcnt }]) => ({
          domain: domainName(domain),
          total,
          percentage: pcnt,
        }))
      return {
        total: data.total,
        resolved: { total: data.resolved.total, percentage: data.resolved.pcnt },
        blocked: { total: data.blocked.total, percentage: data.blocked.pcnt },
        blocklistSize: data.blocklist_size,
        since: data.start_time * 1000,
        passedDomains: domains(data.top),
        blockedDomains: domains(data.top_blocked),
      }
    },
  })

  /**
   * What the overview tab shows: the span of each chart in hours (an
   * `UnboundSpan`), and how many domains each list has. Its Refresh button
   * reads them again.
   */
  const querySpan = ref('24')
  const clientSpan = ref('24')
  const domains = ref('10')

  const isOn = computed(() => enabled.data === true)
  const loadQueries = async () => {
    if (isOn.value) await queries.load(querySpan.value as UnboundSpan)
  }
  const loadClients = async () => {
    if (isOn.value) await clients.load(clientSpan.value as UnboundSpan)
  }
  const loadTotals = async () => {
    if (isOn.value) await totals.load(domains.value)
  }
  /** The charts and totals the overview shows; nothing while the firewall keeps none. */
  const loadOverview = () => Promise.all([loadQueries(), loadClients(), loadTotals()])

  /** Reading the charts again while they are live: nothing shows it as loading. */
  const isRefreshing = ref(false)
  async function refreshCharts() {
    if (queries.loading || clients.loading) return
    isRefreshing.value = true
    try {
      await Promise.all([loadQueries(), loadClients()])
    } finally {
      isRefreshing.value = false
    }
  }
  const isOverviewLoading = computed(
    () => ((queries.loading || clients.loading) && !isRefreshing.value) || totals.loading
  )

  return {
    enabled,
    queries,
    clients,
    totals,
    querySpan,
    clientSpan,
    domains,
    isOn,
    loadQueries,
    loadClients,
    loadTotals,
    loadOverview,
    isRefreshing,
    refreshCharts,
    isOverviewLoading,
  }
})
