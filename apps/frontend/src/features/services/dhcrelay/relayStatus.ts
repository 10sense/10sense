import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import type { RelayState } from './stores/relays'

/** The dot of a relay: its daemon runs, does not, or was not started. */
export function relayStatus(state: RelayState): RowStatus {
  switch (state) {
    case 'running':
      return { severity: 'success', label: msg('services.dhcp_relay.relays.states.running') }
    case 'stopped':
      return { severity: 'danger', label: msg('services.dhcp_relay.relays.states.stopped') }
    default:
      return { severity: 'secondary', label: msg('services.dhcp_relay.relays.states.off') }
  }
}
