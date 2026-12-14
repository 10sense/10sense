import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { msg } from '@shared/i18n/message'
import {
  RoutingTableSchema,
  RouteRemovalSchema,
  type RoutingTableRow,
} from '@shared/zod/routing/routingTable.dto'
import { actionSlice, listSlice } from '@/store/slices'

// The kernel routing table (DiagnosticsInterface get_routes, del_route).
//
// Upstream notes:
// - show_routes.py groups by destination alone, so the IPv4 and IPv6 "default"
//   routes end up in one group, which the legacy page shows as ECMP. Flattening
//   the groups keeps each route with its own values.
// - del_route.py discards a gateway that is not an IP address (a name from the
//   resolved view, "link#3"), so `route delete` then matches on the
//   destination alone and may remove a different route of that destination.
//   Removal is therefore offered for every row with a gateway, as upstream
//   does, and the confirmation names the exact route.
// - delRouteAction answers "not_found" both when nothing matched and when the
//   kernel refused, so the two cannot be told apart.
// - Removing acts on the live kernel table at once: there is no apply step,
//   and a static route that still exists in the config comes back on the next
//   reconfigure.

export type RouteTableFamily = 'all' | 'ipv4' | 'ipv6'

export interface RoutingTableEntry {
  id: string
  protocol: 'IPv4' | 'IPv6'
  /** Wire value for del_route. */
  family: 'ipv4' | 'ipv6'
  destination: string
  gateway: string
  flags: string
  /** Device, with the assigned interface name if any: "WAN (vtnet0)". */
  interfaceName: string
}

function toEntry(row: RoutingTableRow): RoutingTableEntry {
  return {
    id: [row.proto, row.destination, row.gateway, row.netif].join(','),
    protocol: row.proto === 'ipv6' ? 'IPv6' : 'IPv4',
    family: row.proto,
    destination: row.destination,
    gateway: row.gateway,
    flags: row.flags,
    interfaceName: row.intf_description ? `${row.intf_description} (${row.netif})` : row.netif,
  }
}

/** Whether a row can be removed: upstream offers it only for routes with a gateway. */
export const isRemovable = (entry: RoutingTableEntry) => entry.gateway !== ''

export const useRoutingTableStore = defineStore('routing/table', () => {
  /** Resolve names (slower on the firewall); reloads the table when changed. */
  const resolve = ref(false)
  const family = ref<RouteTableFamily>('all')
  const search = ref('')

  const list = listSlice<RoutingTableEntry>({
    loadFailed: msg('routing.table.errors.load'),
    async fetch() {
      const rows = RoutingTableSchema.parse(
        await getJson(
          '/diagnostics/interface/get_routes',
          undefined,
          resolve.value ? { resolve: 'yes' } : undefined
        )
      )
      return rows.flatMap((row) => ('_children' in row ? row._children : [row])).map(toEntry)
    },
  })

  watch(resolve, () => {
    void list.load()
  })

  const familyCounts = computed(() => ({
    all: list.rows.length,
    ipv4: list.rows.filter((r) => r.family === 'ipv4').length,
    ipv6: list.rows.filter((r) => r.family === 'ipv6').length,
  }))

  const filtered = computed(() => {
    const needle = search.value.trim().toLowerCase()
    return list.rows.filter(
      (r) =>
        (family.value === 'all' || r.family === family.value) &&
        (!needle ||
          [r.destination, r.gateway, r.flags, r.interfaceName].some((v) =>
            v.toLowerCase().includes(needle)
          ))
    )
  })

  const filtersActive = computed(() => family.value !== 'all' || search.value.trim() !== '')

  /** Removes one route from the kernel table; `running` is the row's id. */
  const removal = actionSlice<[entry: RoutingTableEntry]>({
    failed: msg('routing.table.errors.remove'),
    key: (entry) => entry.id,
    done: (entry) =>
      msg('routing.table.notify.removed', {
        destination: entry.destination,
        gateway: entry.gateway,
      }),
    async run(entry) {
      try {
        const { message } = RouteRemovalSchema.parse(
          await postJson('/diagnostics/interface/del_route', {
            family: entry.family,
            destination: entry.destination,
            gateway: entry.gateway,
          })
        )
        if (message !== 'found') {
          const params = { destination: entry.destination, gateway: entry.gateway }
          return [
            msg(
              message === 'error'
                ? 'routing.table.errors.not_received'
                : 'routing.table.errors.not_found',
              params
            ),
          ]
        }
      } finally {
        await list.load()
      }
    },
  })

  return {
    list,
    resolve,
    family,
    search,
    familyCounts,
    filtered,
    filtersActive,
    removal,
  }
})
