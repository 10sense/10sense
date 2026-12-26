/** Syslog's severities by name, as the firewall gives them, most severe first. */
export const severities = [
  'Emergency',
  'Alert',
  'Critical',
  'Error',
  'Warning',
  'Notice',
  'Informational',
  'Debug',
] as const

/** The chip colour of a severity: errors and worse, warnings, the rest none. */
export function severityColor(name: string): string | undefined {
  const rank = (severities as readonly string[]).indexOf(name)
  if (rank === -1 || rank > 4) return undefined
  return rank === 4 ? 'warning' : 'error'
}
