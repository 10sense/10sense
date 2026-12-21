import { formatNumber } from '@/lib/format'
import { categorySource } from '@/features/app/components/charts/categorySource'
import type { FirewallLogStat } from '@shared/zod/firewall/log.dto'

/** The newest filter log entries counted by one field, the most common first. */
export const logCountsSource = (counts: readonly FirewallLogStat[], name: string) =>
  categorySource(
    name,
    counts.map(({ label, value }) => ({ label, value })),
    formatNumber
  )
