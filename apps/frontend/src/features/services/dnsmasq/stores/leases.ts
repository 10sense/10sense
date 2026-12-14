import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { LeaseSearchSchema, type LeaseRow } from '@shared/zod/services/dnsmasq.dto'

export interface Lease {
  /** The address: a lease's key. */
  id: string
  ip: string
  hostname: string
  mac: string
  /** The maker of the network card, from the MAC address; empty when unknown. */
  vendor: string
  /** DHCPv6 only. */
  iaid: string
  /** The client identifier: a DHCPv6 lease's DUID. */
  clientId: string
  /** The interface's name, e.g. "LAN". */
  interface: string
  /** When it runs out (ms); 0 for a lease that never does. */
  expires: number
  /** A host entry hands out this address. */
  reserved: boolean
  /** How the host entry finds the client: by client identifier or MAC address. */
  reservedBy: 'client_id' | 'hwaddr' | null
}

function toLease(row: LeaseRow): Lease {
  const reservedBy = row.is_reserved.includes('client_id')
    ? 'client_id'
    : row.is_reserved.includes('hwaddr')
      ? 'hwaddr'
      : null
  return {
    id: row.address,
    ip: row.address,
    hostname: row.hostname === '*' ? '' : row.hostname,
    mac: row.hwaddr,
    vendor: row.mac_info,
    iaid: row.iaid,
    clientId: row.client_id === '*' ? '' : row.client_id,
    interface: row.if_descr,
    expires: row.expire * 1000,
    reserved: row.is_reserved.length > 0,
    reservedBy,
  }
}

/** The DHCP leases dnsmasq handed out (LeasesController), read-only. */
export const useDnsmasqLeasesStore = defineStore('services/dnsmasq/leases', () => {
  /** True once the leases have loaded: a lease's drawer waits until then. */
  const isLoaded = ref(false)

  const list = listSlice<Lease>({
    loadFailed: msg('services.dnsmasq.leases.errors.load'),
    async fetch() {
      const { rows } = LeaseSearchSchema.parse(await postSearch('/dnsmasq/leases/search'))
      isLoaded.value = true
      return rows.map(toLease)
    },
  })

  return { list, isLoaded }
})
