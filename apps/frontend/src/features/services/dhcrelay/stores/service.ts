import { defineStore } from 'pinia'
import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice } from '@/store/slices'
import { useDhcRelayRelaysStore } from './relays'

/**
 * The relays (OPNsense\DHCRelay\Api\ServiceController): one apply for both
 * lists, as upstream's Apply. Upstream has no status or start and stop of its
 * own: each relay runs as a daemon of its own, whose state its row shows.
 */
export const useDhcRelayServiceStore = defineStore('services/dhcrelay/service', () => {
  const apply = applySlice({
    applied: 'services.dhcp_relay.applied',
    id: 'apply:dhcrelay',
    run: () =>
      postJson('/dhcrelay/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
    // The relays' daemons have started or stopped.
    afterApply: async () => {
      await useDhcRelayRelaysStore().list.load()
    },
  })

  return { apply }
})
