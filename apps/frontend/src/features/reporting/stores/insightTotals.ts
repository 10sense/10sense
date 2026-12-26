import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { InsightSeriesSchema } from '@shared/zod/reporting/insight.dto'
import { lookUpNames } from '@/lib/reverseLookup'
import { fetchTop } from './insight'

/** Upstream's ranges: their length and resolution in seconds. */
export const insightRanges = {
  '2h': { length: 7200, resolution: 30 },
  '8h': { length: 28_800, resolution: 300 },
  '24h': { length: 86_400, resolution: 300 },
  '7d': { length: 604_800, resolution: 3600 },
  '14d': { length: 1_209_600, resolution: 3600 },
  '30d': { length: 2_592_000, resolution: 86_400 },
  '60d': { length: 5_184_000, resolution: 86_400 },
  '90d': { length: 7_776_000, resolution: 86_400 },
  '182d': { length: 15_724_800, resolution: 86_400 },
  '1y': { length: 31_536_000, resolution: 86_400 },
} as const
export type InsightRange = keyof typeof insightRanges

export interface InsightSeries {
  device: string
  /** The interface's name, or its device when it is no longer assigned. */
  name: string
  /** Bits per second. */
  values: (number | null)[]
}

export interface InsightTotals {
  /** In milliseconds. */
  times: number[]
  in: InsightSeries[]
  out: InsightSeries[]
}

export interface InsightTop {
  bytes: { in: number; out: number }
  packets: { in: number; out: number }
  /** `label` is '' for what is beyond the number asked for. */
  ports: { label: string; value: number }[]
  sources: { label: string; value: number }[]
}

/** From the start of an hour, as upstream does, until now. */
export function timesOf(range: InsightRange) {
  const { length, resolution } = insightRanges[range]
  const to = Math.round(Date.now() / 1000)
  return { from: Math.floor((to - length) / 3600) * 3600, to, resolution }
}

/** The totals of a time range (NetworkinsightController). */
export const useInsightTotalsStore = defineStore('reporting/insight/totals', () => {
  /** Of every interface. */
  const series = dataSlice<InsightTotals, [range: InsightRange]>({
    loadFailed: msg('reporting.insight.errors.load_series'),
    async fetch(range) {
      const { from, to, resolution } = timesOf(range)
      const records = InsightSeriesSchema.parse(
        await getJson(
          '/diagnostics/networkinsight/timeserie/{provider}/{measure}/{from_date}/{to_date}/{resolution}/{field}',
          {
            provider: 'FlowInterfaceTotals',
            measure: 'bps',
            from_date: String(from),
            to_date: String(to),
            resolution: String(resolution),
            field: 'if,direction',
          },
          undefined,
          // The firewall adds up the flows of the whole range for each answer.
          { timeout: 60_000 }
        )
      )
      const times = [
        ...new Set(records.flatMap(({ values }) => values.map(([time]) => time))),
      ].sort((a, b) => a - b)
      const inDirection = (direction: string) =>
        records
          .filter((record) => record.direction === direction)
          .map((record) => {
            const device = record.key.split(',')[0] ?? ''
            const at = new Map(record.values)
            return {
              device,
              name: record.interface ?? device,
              values: times.map((time) => at.get(time) ?? null),
            }
          })
      return { times, in: inDirection('in'), out: inDirection('out') }
    },
  })

  /** Of one interface, or of all when `device` is ''. */
  const top = dataSlice<
    InsightTop,
    [range: InsightRange, device: string, lookUp: boolean, count: number]
  >({
    loadFailed: msg('reporting.insight.errors.load_top'),
    async fetch(range, device, lookUp, count) {
      const { from, to } = timesOf(range)
      const query = { from, to, max: count, filters: { if: device } }
      const total = async (measure: 'octets' | 'packets') => {
        const records = await fetchTop({
          ...query,
          provider: 'FlowInterfaceTotals',
          fields: ['direction'],
          measure,
        })
        const of = (direction: string) =>
          records.find((record) => record.direction === direction)?.total ?? 0
        return { in: of('in'), out: of('out') }
      }
      const [bytes, packets, ports, sources] = await Promise.all([
        total('octets'),
        total('packets'),
        fetchTop({
          ...query,
          provider: 'FlowDstPortTotals',
          fields: ['dst_port', 'protocol'],
          measure: 'octets',
        }),
        fetchTop({
          ...query,
          provider: 'FlowSourceAddrTotals',
          fields: ['src_addr'],
          measure: 'octets',
        }),
      ])
      const addresses = sources.map((record) => record.src_addr).filter(Boolean)
      const names = lookUp ? await lookUpNames(addresses) : new Map<string, string>()
      return {
        bytes,
        packets,
        ports: ports.map((record) => ({ label: record.label ?? '', value: record.total })),
        sources: sources.map((record) => ({
          label: names.get(record.src_addr) ?? record.src_addr,
          value: record.total,
        })),
      }
    },
  })

  return { series, top }
})
