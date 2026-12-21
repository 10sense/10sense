import { timeSource } from '@/features/app/components/charts/timeSource'
import type { QueryCounts } from '../stores/unboundOverview'

/** DNS queries over time: all of them, and the blocked ones. */
export const unboundQueriesSource = (
  { times, total, blocked }: QueryCounts,
  names: { total: string; blocked: string }
) =>
  timeSource(times, [
    { name: names.total, colorSlot: 1, values: total },
    { name: names.blocked, colorSlot: 2, values: blocked },
  ])
