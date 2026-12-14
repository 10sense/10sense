import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { lookUpNames } from '@/features/reporting/stores/insight'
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

/** Upstream asks for the names of this many addresses at a time. */
const BATCH = 50

/** The hosts hostwatch discovered (ServiceController `search`), read-only. */
export const useHostwatchHostsStore = defineStore('interfaces/hostwatch/hosts', () => {
  const list = listSlice<Host>({
    loadFailed: msg('interfaces.hostwatch.hosts.errors.load'),
    async fetch() {
      const { rows } = HostSearchSchema.parse(await postSearch('/hostdiscovery/service/search'))
      return rows.map(toHost)
    },
  })

  /**
   * Host names by address, from reverse DNS: null while the lookup runs, ''
   * for an address without one. Kept across reloads, as upstream.
   */
  const names = reactive(new Map<string, string | null>())

  /** Looks up the names of the addresses not looked up yet. A failed lookup leaves them nameless. */
  async function lookUp(addresses: readonly string[]) {
    const unknown = [...new Set(addresses)].filter((address) => address && !names.has(address))
    for (const address of unknown) names.set(address, null)
    const batches: string[][] = []
    for (let i = 0; i < unknown.length; i += BATCH) batches.push(unknown.slice(i, i + BATCH))
    await Promise.all(
      batches.map(async (batch) => {
        const found = await lookUpNames(batch).catch(() => new Map<string, string>())
        for (const address of batch) names.set(address, found.get(address) ?? '')
      })
    )
  }

  return { list, names, lookUp }
})
