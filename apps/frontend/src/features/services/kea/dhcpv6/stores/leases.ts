import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg, text } from '@shared/i18n/message'
import { Lease6SearchSchema, LeaseDeleteSchema, type Lease6Row } from '@shared/zod/services/kea.dto'

/** Kea's lease states. */
export type LeaseState = 'assigned' | 'declined' | 'expired' | 'released' | 'registered'

const states: Record<number, LeaseState> = {
  0: 'assigned',
  1: 'declined',
  2: 'expired',
  3: 'released',
  4: 'registered',
}

export interface Lease6 {
  /** The address: a lease's key. */
  id: string
  ip: string
  /** The length of a delegated prefix; 128 for an address. */
  prefixLength: number
  /** A delegated prefix (IA_PD), not an address (IA_NA). */
  delegated: boolean
  /** Kea's lease type: IA_NA, IA_PD. */
  type: string
  duid: string
  iaid: string
  mac: string
  /** The maker of the network card, from the MAC address; empty when unknown. */
  vendor: string
  hostname: string
  /** The interface's name, e.g. "LAN"; empty when no interface's network holds the address. */
  interface: string
  /** When it was handed out or last renewed (ms). */
  start: number
  expires: number
  /** In seconds. */
  lifetime: number
  state: LeaseState | null
  /** A reservation hands out this address. */
  reserved: boolean
  /** How the reservation finds the client: by DUID or MAC address. */
  reservedBy: 'duid' | 'hwaddr' | null
  /** The uuid of the subnet the lease is in; empty for one Kea knows nothing more of. */
  subnetId: string
  /** The subnet's prefix is dynamic; false on a firewall before 26.7.12, which does not tell. */
  dynamicPrefix: boolean
  /** The host part of an address in a subnet of a dynamic prefix, e.g. "::1a4"; else empty. */
  ipSuffix: string
}

function toLease(row: Lease6Row): Lease6 {
  const expires = row.expire * 1000
  const reservedBy = row.is_reserved.includes('duid')
    ? 'duid'
    : row.is_reserved.includes('hwaddr')
      ? 'hwaddr'
      : null
  return {
    id: row.address,
    ip: row.address,
    prefixLength: row.prefix_len,
    delegated: row.type === 'IA_PD',
    type: row.type,
    duid: row.duid,
    iaid: row.iaid,
    mac: row.hwaddr,
    vendor: row.mac_info,
    hostname: row.hostname,
    interface: row.if_descr,
    start: expires - row.valid_lifetime * 1000,
    expires,
    lifetime: row.valid_lifetime,
    state: states[row.state] ?? null,
    reserved: row.is_reserved.length > 0,
    reservedBy,
    subnetId: row.subnet_uuid,
    dynamicPrefix: row.dynamic_prefix,
    ipSuffix: row.ip_address_suffix,
  }
}

/** DHCPv6 leases (Leases6Controller), as Kea holds them: addresses and delegated prefixes. */
export const useKeaLeases6Store = defineStore('services/kea/dhcpv6/leases', () => {
  /** True once the leases have loaded: a lease's drawer waits until then. */
  const isLoaded = ref(false)

  const list = listSlice<Lease6>({
    loadFailed: msg('services.kea.dhcpv6.leases.errors.load'),
    async fetch() {
      const { rows } = Lease6SearchSchema.parse(await postSearch('/kea/leases6/search'))
      isLoaded.value = true
      return rows.map(toLease)
    },
  })

  /**
   * Deletes a lease from Kea at once (no apply): the address can be handed out
   * again. `name` is for the messages.
   */
  const removal = actionSlice<[ip: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv6.leases.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.leases.notify.removed', { name }),
    async run(ip) {
      const result = LeaseDeleteSchema.parse(
        await postJson('/kea/leases6/del_lease/{ips}', {}, { ips: ip })
      )
      if (result.status !== 'ok') return result.message ? [text(result.message)] : []
      await list.load()
    },
  })

  return { list, isLoaded, removal }
})
