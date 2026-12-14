import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg, text } from '@shared/i18n/message'
import { Lease4SearchSchema, LeaseDeleteSchema, type Lease4Row } from '@shared/zod/services/kea.dto'

/** Kea's lease states. */
export type LeaseState = 'assigned' | 'declined' | 'expired' | 'released' | 'registered'

const states: Record<number, LeaseState> = {
  0: 'assigned',
  1: 'declined',
  2: 'expired',
  3: 'released',
  4: 'registered',
}

export interface Lease4 {
  /** The address: a lease's key. */
  id: string
  ip: string
  mac: string
  /** The maker of the network card, from the MAC address; empty when unknown. */
  vendor: string
  clientId: string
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
  /** How the reservation finds the client: by MAC address or client ID. */
  reservedBy: 'hwaddr' | 'client_id' | null
  /** The uuid of the subnet the lease is in; empty for one Kea knows nothing more of. */
  subnetId: string
}

function toLease(row: Lease4Row): Lease4 {
  const expires = row.expire * 1000
  const reservedBy = row.is_reserved.includes('client_id')
    ? 'client_id'
    : row.is_reserved.includes('hwaddr')
      ? 'hwaddr'
      : null
  return {
    id: row.address,
    ip: row.address,
    mac: row.hwaddr,
    vendor: row.mac_info,
    clientId: row.client_id,
    hostname: row.hostname,
    interface: row.if_descr,
    start: expires - row.valid_lifetime * 1000,
    expires,
    lifetime: row.valid_lifetime,
    state: states[row.state] ?? null,
    reserved: row.is_reserved.length > 0,
    reservedBy,
    subnetId: row.subnet_uuid,
  }
}

/** DHCPv4 leases (Leases4Controller), as Kea holds them. */
export const useKeaLeases4Store = defineStore('services/kea/dhcpv4/leases', () => {
  /** True once the leases have loaded: a lease's drawer waits until then. */
  const isLoaded = ref(false)

  const list = listSlice<Lease4>({
    loadFailed: msg('services.kea.dhcpv4.leases.errors.load'),
    async fetch() {
      const { rows } = Lease4SearchSchema.parse(await postSearch('/kea/leases4/search'))
      isLoaded.value = true
      return rows.map(toLease)
    },
  })

  /**
   * Deletes a lease from Kea at once (no apply): the address can be handed out
   * again. `name` is for the messages.
   */
  const removal = actionSlice<[ip: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv4.leases.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv4.leases.notify.removed', { name }),
    async run(ip) {
      const result = LeaseDeleteSchema.parse(
        await postJson('/kea/leases4/del_lease/{ips}', {}, { ips: ip })
      )
      if (result.status !== 'ok') return result.message ? [text(result.message)] : []
      await list.load()
    },
  })

  return { list, isLoaded, removal }
})
