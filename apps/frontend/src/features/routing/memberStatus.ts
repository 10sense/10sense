import { msg, type Message } from '@shared/i18n/message'
import type { RowStatus, Severity } from '@/features/app/components/table/status'

/**
 * Status dot of a gateway group member: the member's own severity and
 * translated status text, or a neutral "Unknown" when no status is known
 * (for example a gateway the status endpoint does not report).
 *
 * Shared by the group list (members from the group status response) and the
 * group drawer (members looked up in the gateway list by name); both pass
 * whatever carries `severity` and `status`, e.g. a `GroupMember` or `GatewayRow`.
 */
export function memberStatus(source?: { severity: Severity; status: Message }): RowStatus {
  return source
    ? { severity: source.severity, label: source.status }
    : { severity: 'secondary', label: msg('routing.status.unknown') }
}
