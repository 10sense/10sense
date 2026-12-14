import { msg } from '@shared/i18n/message'
import type { InstanceStatus } from '@shared/zod/multiadmin/instance.dto'
import type { RowStatus } from './table/status'

/** How a managed firewall's status is shown. `undefined`: not checked yet. */
export function instanceRowStatus(status?: InstanceStatus['status']): RowStatus {
  switch (status) {
    case 'online':
      return { severity: 'success', label: msg('multiadmin.status.online') }
    case 'offline':
      return { severity: 'danger', label: msg('multiadmin.status.offline') }
    case 'key_rejected':
      return { severity: 'warning', label: msg('multiadmin.status.key_rejected') }
    default:
      return { severity: 'secondary', label: msg('multiadmin.status.unknown') }
  }
}
