import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { useSessionStore } from '@/store/sessionStore'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { AliasReferencesSchema } from '@shared/zod/firewall/aliasUtil.dto'
import { HostSearchSchema } from '@shared/zod/interfaces/hostwatch.dto'
import { singleIp } from '../addressContext'

const ALIASES = '/firewall/alias_util/find_references'
const NEIGHBORS = '/hostdiscovery/service/search'

/** How long (ms) a device counts as one that still uses the address. */
const RECENT = 24 * 60 * 60 * 1000

/** A device that used the address on one of the firewall's networks. */
export interface Neighbor {
  mac: string
  /** The maker of the network card, from the MAC address; empty when unknown. */
  vendor: string
  /** The interface's description, or its device when it has no assignment. */
  interfaceName: string
  /** In milliseconds; null from the ARP and NDP tables, which don't tell. */
  lastSeen: number | null
}

/**
 * What the firewall knows now about one address, for `IpAddressContextPanel`: one panel
 * is open at a time. The pages' own stores are left alone, as they hold what
 * the list behind the panel shows.
 *
 * Neighbors come from hostwatch, not from ARP and NDP: one request covers IPv4
 * and IPv6, and it also knows devices that are offline. While hostwatch is off
 * the firewall answers from ARP and NDP itself.
 */
export const useAddressLookupStore = defineStore('app/addressLookup', () => {
  const session = useSessionStore()

  /** The pf tables that hold the address, on its own or in a network. */
  const aliases = dataSlice<string[], [ip: string]>({
    loadFailed: msg('app.address_panel.aliases.error'),
    async fetch(ip) {
      const answer = AliasReferencesSchema.parse(
        // It only reads, so it may wait through an outage.
        await postJson(ALIASES, { ip }, undefined, { retry: true })
      )
      if (answer.status !== 'ok') throw new Error(answer.status)
      return answer.matches ?? []
    },
  })

  /**
   * The last seen first, as the firewall sorts them. Hostwatch never forgets a
   * device, so of the others only those seen lately: they share the address.
   */
  const neighbors = dataSlice<Neighbor[], [ip: string]>({
    loadFailed: msg('app.address_panel.neighbors.error'),
    async fetch(ip) {
      const { rows } = HostSearchSchema.parse(await postSearch(NEIGHBORS, { searchPhrase: ip }))
      return (
        rows
          // The firewall finds the text anywhere: 10.0.0.2 in 10.0.0.20 too.
          .filter((row) => singleIp(row.ip_address) === ip)
          .map((row) => ({
            mac: row.ether_address,
            vendor: row.organization_name ?? '',
            interfaceName: row.interface_name,
            lastSeen: Date.parse(row.last_seen) || null,
          }))
          .filter(
            ({ lastSeen }, i) => i === 0 || lastSeen === null || Date.now() - lastSeen < RECENT
          )
      )
    },
  })

  /**
   * Forgets the last address and looks up this one, as far as the user has the
   * privilege; null looks up nothing.
   */
  function lookUp(ip: string | null) {
    aliases.clear()
    neighbors.clear()
    if (ip === null) return
    if (session.can(`/api${ALIASES}`)) void aliases.load(ip)
    if (session.can(`/api${NEIGHBORS}`)) void neighbors.load(ip)
  }

  return { aliases, neighbors, lookUp }
})
