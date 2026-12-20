import { ref } from 'vue'
import { defineStore } from 'pinia'
import { dataSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { lookUpNames } from '@/lib/reverseLookup'
import { fetchTop } from './insight'

export interface Flow {
  id: string
  /** '' for what is beyond the largest 100. */
  service: string
  source: string
  destination: string
  interfaceDevice: string
  bytes: number
  /** Of the selection, from 0 to 1. */
  share: number
  /** In milliseconds; null when unknown. */
  lastSeen: number | null
}

export interface FlowFilters {
  /** Dates, as yyyy-MM-dd. */
  from: string
  to: string
  /** '' for all. */
  device: string
  port: string
  destination: string
  source: string
}

/** The seconds in which a day starts and ends. Upstream's days are in UTC. */
export const dayStart = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000
export const dayEnd = (date: string) => dayStart(date) + 86_399

/** The date, as yyyy-MM-dd in UTC, `days` days ago. */
export const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

/** The largest flows (NetworkinsightController, `top` of FlowSourceAddrDetails). */
export const useInsightDetailsStore = defineStore('reporting/insight/details', () => {
  const isLoaded = ref(false)
  const filters = ref<FlowFilters>({
    from: daysAgo(1),
    to: daysAgo(0),
    device: '',
    port: '',
    destination: '',
    source: '',
  })

  const list = listSlice<Flow>({
    loadFailed: msg('reporting.insight.errors.load_flows'),
    async fetch() {
      const { from, to, device, port, destination, source } = filters.value
      const records = await fetchTop({
        provider: 'FlowSourceAddrDetails',
        from: dayStart(from),
        to: dayEnd(to),
        fields: ['service_port', 'protocol', 'if', 'src_addr', 'dst_addr'],
        measure: 'octets',
        max: 100,
        filters: { if: device, service_port: port, src_addr: source, dst_addr: destination },
      })
      const total = records.reduce((sum, record) => sum + record.total, 0)
      isLoaded.value = true
      return records.map((record): Flow => {
        const { service_port, protocol, src_addr, dst_addr } = record
        return {
          id: [service_port, protocol, record.if, src_addr, dst_addr].join(' ').trim() || 'other',
          service: record.label ?? '',
          source: src_addr,
          destination: dst_addr,
          interfaceDevice: record.if,
          bytes: record.total,
          share: total ? record.total / total : 0,
          lastSeen: Number(record.last_seen) ? Number(record.last_seen) * 1000 : null,
        }
      })
    },
  })

  /** The names of a flow's addresses. */
  const names = dataSlice<{ flowId: string; names: Map<string, string> }, [flow: Flow]>({
    loadFailed: msg('reporting.insight.details.lookup.failed'),
    async fetch({ id, source, destination }) {
      return { flowId: id, names: await lookUpNames([source, destination].filter(Boolean)) }
    },
  })

  return { list, isLoaded, filters, names }
})
