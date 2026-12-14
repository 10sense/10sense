import { text } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import type { MonitStatus } from './stores/status'

/**
 * The dot of a service, labelled with Monit's own status: green when it
 * passes, grey when Monit does not watch it, amber while it starts watching,
 * red when a check fails.
 */
export function monitStatus({ status, monitoring }: MonitStatus): RowStatus {
  const label = text(status || monitoring)
  if (status === 'OK') return { severity: 'success', label }
  if (/^not monitored/i.test(monitoring)) return { severity: 'secondary', label }
  if (/^(initializing|waiting)/i.test(monitoring)) return { severity: 'warning', label }
  return { severity: 'danger', label }
}
