import { timeSource } from '@/features/app/components/charts/timeSource'
import type { InsightSeries } from '../stores/insightTotals'

/**
 * The totals of one direction: a line per interface, named and coloured as
 * everywhere else. Which interfaces, and in what order, is the caller's.
 */
export const insightTotalsSource = (
  times: readonly number[],
  series: readonly InsightSeries[],
  { nameOf, slotOf }: { nameOf: (device: string) => string; slotOf: (name: string) => number }
) =>
  timeSource(
    times,
    series.map(({ device, values }) => {
      const name = nameOf(device)
      return { name, colorSlot: slotOf(name), values }
    })
  )
