import { formatMeasure } from '@/lib/format'
import { timeSource } from '@/features/app/components/charts/timeSource'
import type { HealthChart } from '../stores/healthGraph'

/** A value in the firewall's unit: `%` right after it, others after a space. */
export const healthFormat = (unit: string) => (value: number) =>
  unit === '%' ? `${formatMeasure(value)}%` : `${formatMeasure(value)} ${unit}`.trim()

/** One chart of a health report: a line per field, each in its own unit. */
export const healthChartSource = ({ times, series }: HealthChart) =>
  timeSource(
    times,
    series.map(({ name, unit, values }, i) => ({
      name,
      colorSlot: i + 1,
      values,
      format: healthFormat(unit),
    }))
  )
