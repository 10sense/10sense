import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { InsightInterfacesSchema } from '@shared/zod/reporting/insight.dto'
import { NetflowCacheSchema } from '@shared/zod/reporting/netflow.dto'

export interface NetflowCacheRow {
  /** The netgraph node: "netflow_vtnet0". */
  flow: string
  interface: string
  destinations: number
  sources: number
  packets: number
}

/** What NetFlow has in its cache (NetflowController, `cache_stats`). */
export const useNetflowCacheStore = defineStore('reporting/netflow/cache', () => {
  const isLoaded = ref(false)
  const list = listSlice<NetflowCacheRow>({
    loadFailed: msg('reporting.netflow.cache.errors.load'),
    async fetch() {
      const [stats, names] = await Promise.all([
        getJson('/diagnostics/netflow/cache_stats').then((data) => NetflowCacheSchema.parse(data)),
        getJson('/diagnostics/networkinsight/get_interfaces').then((data) =>
          InsightInterfacesSchema.parse(data)
        ),
      ])
      isLoaded.value = true
      return Object.entries(stats)
        .map(([flow, row]) => {
          // Upstream cuts eight characters off, which leaves "netflow_vtnet0" of
          // "ksocket_netflow_vtnet0".
          const device = flow.replace(/^.*netflow_/, '') || row.if
          return {
            flow,
            interface: names[device] ?? device,
            destinations: row.DstIPaddresses,
            sources: row.SrcIPaddresses,
            packets: row.Pkts,
          }
        })
        .sort((a, b) => a.flow.localeCompare(b.flow))
    },
  })
  return { list, isLoaded }
})
