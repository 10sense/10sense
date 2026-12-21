import { formatBytes } from '@/lib/format'
import { categorySource } from '@/features/app/components/charts/categorySource'
import type { InsightTop } from '../stores/insightTotals'

/** A top list of Insight (bytes), the largest first; `other` names what is beyond it. */
export const insightTopSource = (
  items: InsightTop['ports'],
  { name, other }: { name: string; other: string }
) =>
  categorySource(
    name,
    items.map(({ label, value }) => ({ label: label || other, value })),
    formatBytes
  )
