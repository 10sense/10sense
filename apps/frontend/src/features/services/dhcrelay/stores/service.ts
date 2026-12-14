import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { applySlice } from '@/store/slices'
import { useDhcRelayRelaysStore } from './relays'

const LONG = { timeout: 120_000 }

/**
 * The relays (OPNsense\DHCRelay\Api\ServiceController): one apply for both
 * lists, as upstream's Apply. Upstream has no status or start and stop of its
 * own: each relay runs as a daemon of its own, whose state its row shows.
 */
export const useDhcRelayServiceStore = defineStore('services/dhcrelay/service', () => {
  const apply = applySlice({
    applied: 'services.dhcp_relay.applied',
    id: 'apply:dhcrelay',
    storageKey: '10sense.services.dhcrelay.pending',
    run: () => postJson('/dhcrelay/service/reconfigure', {}, undefined, LONG),
    // The relays' daemons have started or stopped.
    afterApply: async () => {
      await useDhcRelayRelaysStore().list.load()
    },
  })

  return { apply }
})
