import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatsSchema, ThreadStatsSchema, type ThreadStats } from '@shared/zod/services/unbound.dto'

export interface UnboundStats {
  /** In ms, as the firewall's clock says. */
  now: number
  /** Seconds. */
  uptime: number
  /** Seconds since the counters were last reset. */
  elapsed: number
  /** The total, then each thread by number. */
  columns: { id: string; thread: number | null; stats: ThreadStats }[]
}

/** Unbound's counters (DiagnosticsController `stats`, `unbound-control stats`). */
export const useUnboundStatisticsStore = defineStore('services/unbound/statistics', () => {
  const stats = dataSlice<UnboundStats>({
    loadFailed: msg('services.unbound.statistics.errors.load'),
    async fetch() {
      const { status, data } = StatsSchema.parse(await getJson('/unbound/diagnostics/stats'))
      if (status !== 'ok') throw new Error(`Unbound statistics: ${status}`)
      const threads = Object.keys(data)
        .flatMap((key) => {
          const match = /^thread(\d+)$/.exec(key)
          return match ? [{ key, thread: Number(match[1]) }] : []
        })
        .sort((a, b) => a.thread - b.thread)
        .map(({ key, thread }) => ({
          id: key,
          thread,
          stats: ThreadStatsSchema.parse(data[key]),
        }))
      return {
        now: Number(data.time.now) * 1000,
        uptime: Number(data.time.up),
        elapsed: Number(data.time.elapsed),
        columns: [{ id: 'total', thread: null, stats: data.total }, ...threads],
      }
    },
  })

  return { stats }
})
