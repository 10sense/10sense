import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'

/** The dot of a record that can be turned off. */
export const enabledStatus = (enabled: boolean): RowStatus =>
  enabled
    ? { severity: 'success', label: msg('services.common.status.enabled') }
    : { severity: 'secondary', label: msg('services.common.status.disabled') }
