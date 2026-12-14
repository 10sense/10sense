import { formatNumber } from '@/lib/format'
import type { CounterValue } from '../../stores/logging/statistics'

/** A counter as the language writes numbers; text from the firewall stays as it is. */
export function formatCounter(value: CounterValue): string {
  return typeof value === 'number' ? formatNumber(value) : value
}
