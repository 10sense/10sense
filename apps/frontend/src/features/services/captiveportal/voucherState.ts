import type { RowStatus } from '@/features/app/components/table/status'
import { msg } from '@shared/i18n/message'
import type { VoucherState } from './stores/vouchers'

/** Badge colour of a voucher's state: green in use, red expired, grey unused. */
export const stateVariant = (state: VoucherState) =>
  state === 'valid' ? 'success' : state === 'expired' ? 'danger' : 'secondary'

/** The list's status dot, as the mock: green in use, red expired. */
export function stateStatus(state: VoucherState): RowStatus {
  if (state === 'valid') {
    return { severity: 'success', label: msg('services.captive_portal.vouchers.states.valid') }
  }
  if (state === 'expired') {
    return { severity: 'danger', label: msg('services.captive_portal.vouchers.states.expired') }
  }
  return { severity: 'secondary', label: msg('services.captive_portal.vouchers.states.unused') }
}
