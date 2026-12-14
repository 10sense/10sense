import type { RowStatus } from '@/features/app/components/table/status'
import { msg } from '@shared/i18n/message'

/** The `StatusDot` of a record with an enabled flag. */
export const enabledStatus = (enabled: boolean): RowStatus =>
  enabled
    ? { severity: 'success', label: msg('vpn.record_list.status.enabled') }
    : { severity: 'secondary', label: msg('vpn.record_list.status.disabled') }
