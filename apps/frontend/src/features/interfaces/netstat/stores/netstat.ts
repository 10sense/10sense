import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice, type DataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { NetstatEntriesSchema, NetstatSchema } from '@shared/zod/interfaces/netstat.dto'
import { toTree, type StatisticsNode } from '@/features/app/components/tree/statisticsTree'
import {
  netstatEndpoints,
  netstatSections,
  netstatTopLevels,
  type NetstatSection,
} from '../netstat'

// netstat's statistics, one section at a time (Diagnostics InterfaceController
// `get_*_statistics`). Read only.
//
// Upstream notes:
// - Each tab loads its section when it is first shown, and again on refresh.
// - Interfaces are named "[LAN] (vtnet0) / address" and sockets
//   "tcp4/[local-remote]" by upstream, with sockstat's process merged in.

export const useNetstatStore = defineStore('interfaces/netstat', () => {
  const sections = Object.fromEntries(
    netstatSections.map((section) => [
      section,
      dataSlice<StatisticsNode[]>({
        loadFailed: msg('interfaces.netstat.errors.load'),
        async fetch() {
          const answer = NetstatSchema.parse(await getJson(netstatEndpoints[section]))
          // The section's own entries, under libxo's top level.
          return toTree(NetstatEntriesSchema.parse(answer[netstatTopLevels[section]]))
        },
      }),
    ])
  ) as Record<NetstatSection, DataSlice<StatisticsNode[], []>>

  return { sections }
})
