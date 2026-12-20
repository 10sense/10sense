import { defineStore } from 'pinia'
import { postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { hostNames } from '@/lib/reverseLookup'
import { msg } from '@shared/i18n/message'
import { HostSearchSchema, type HostRow } from '@shared/zod/interfaces/hostwatch.dto'

export interface Host {
  /** The interface, MAC and IP address together: one host on one interface. */
  id: string
  /** The interface's description, or its device when it has no assignment. */
  interfaceName: string
  ip: string
  mac: string
  /** The maker of the network card, from the MAC address; empty when unknown. */
  organization: string
  /** When hostwatch first and last saw the host (ms); null when it gave no readable time. */
  firstSeen: number | null
  lastSeen: number | null
}

const time = (text: string) => {
  const ms = Date.parse(text)
  return Number.isNaN(ms) ? null : ms
}

function toHost(row: HostRow): Host {
  return {
    id: [row.interface_name, row.ether_address, row.ip_address].join('|'),
    interfaceName: row.interface_name,
    ip: row.ip_address,
    mac: row.ether_address,
    organization: row.organization_name ?? '',
    firstSeen: time(row.first_seen),
    lastSeen: time(row.last_seen),
  }
}

/** The hosts hostwatch discovered (ServiceController `search`), read-only. */
export const useHostwatchHostsStore = defineStore('interfaces/hostwatch/hosts', () => {
  const list = listSlice<Host>({
    loadFailed: msg('interfaces.hostwatch.hosts.errors.load'),
    async fetch() {
      const { rows } = HostSearchSchema.parse(await postSearch('/hostdiscovery/service/search'))
      return rows.map(toHost)
    },
  })

  /** Host names by address, from reverse DNS; kept across reloads, as upstream. */
  const { names, lookUp } = hostNames()

  return { list, names, lookUp }
})
