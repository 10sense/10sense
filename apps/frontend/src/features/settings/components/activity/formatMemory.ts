import { formatBytes, formatNumber } from '@/lib/format'

/** The text for an `InfoList`: empty when the firewall did not report the value, which it shows as a dash. */
export function memoryText(value: number | undefined, kind: 'count' | 'bytes' = 'count'): string {
  if (value === undefined) return ''
  return kind === 'bytes' ? formatBytes(value) : formatNumber(value)
}
