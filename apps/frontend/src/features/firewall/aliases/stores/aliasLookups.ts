import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import {
  CountriesSchema,
  NetworkAliasesSchema,
  UserGroupsSchema,
} from '@shared/zod/firewall/alias.dto'

/** The countries of one region of the world, for GeoIP aliases. */
export interface Region {
  name: string
  countries: Option[]
}

/** What the content of an alias is chosen from, by its type: loaded once, by the drawer. */
export const useAliasLookupsStore = defineStore('firewall/aliasLookups', () => {
  /** Regions by name, their countries by name; countries without a region are left out, as upstream. */
  const regions = dataSlice<Region[]>({
    loadFailed: msg('firewall.aliases.errors.countries'),
    async fetch() {
      const countries = CountriesSchema.parse(await getJson('/firewall/alias/list_countries'))
      const byRegion = new Map<string, Option[]>()
      for (const [code, { name, region }] of Object.entries(countries)) {
        if (region)
          byRegion.set(region, [...(byRegion.get(region) ?? []), { value: code, label: name }])
      }
      const byName = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label)
      return [...byRegion]
        .map(([name, list]) => ({ name, countries: list.sort(byName) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    },
  })

  /** The user groups (by gid), for an OpenVPN group alias. */
  const userGroups = dataSlice<Option[]>({
    loadFailed: msg('firewall.aliases.errors.user_groups'),
    async fetch() {
      const groups = UserGroupsSchema.parse(await getJson('/firewall/alias/list_user_groups'))
      return Object.values(groups).map(({ gid, name }) => ({ value: gid, label: name }))
    },
  })

  /** The aliases a network group can hold: all but ports and external ones. */
  const networkAliases = dataSlice<Option[]>({
    loadFailed: msg('firewall.aliases.errors.network_aliases'),
    async fetch() {
      const aliases = NetworkAliasesSchema.parse(
        await getJson('/firewall/alias/list_network_aliases')
      )
      return Object.values(aliases).map(({ name }) => ({ value: name, label: name }))
    },
  })

  return { regions, userGroups, networkAliases }
})
