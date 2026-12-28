import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The relays and their destinations. */
export const dhcRelaySource: Source = {
  id: 'apply:dhcrelay',
  applied: 'services.dhcp_relay.applied',
  run: () =>
    postJson('/dhcrelay/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
