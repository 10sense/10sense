import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'

/** The dot of an alert: a blocked packet, or one let through. */
export function alertStatus(action: string): RowStatus {
  return action === 'blocked'
    ? { severity: 'danger', label: msg('services.intrusion_detection.alerts.actions.blocked') }
    : { severity: 'warning', label: msg('services.intrusion_detection.alerts.actions.allowed') }
}
