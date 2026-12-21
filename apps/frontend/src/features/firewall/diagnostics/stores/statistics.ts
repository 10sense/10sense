import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice, type DataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatisticsSchema } from '@shared/zod/firewall/pfDiagnostics.dto'
import { toTree, type StatisticsNode } from '@/features/app/components/tree/statisticsTree'
import { statisticsSections, type StatisticsSection } from '../statistics'

// pf's statistics, one section at a time (Diagnostics FirewallController
// `pf_statistics/{section}`). Read only.
//
// Upstream notes:
// - Each tab loads its section when it is first shown, and again on refresh:
//   pfctl answers at once, with the counters as they are now.

export const useStatisticsStore = defineStore('firewall/diagnostics/statistics', () => {
  const sections = Object.fromEntries(
    statisticsSections.map((section) => [
      section,
      dataSlice<StatisticsNode[]>({
        loadFailed: msg('firewall.diagnostics.statistics.errors.load'),
        async fetch() {
          const answer = StatisticsSchema.parse(
            await getJson('/diagnostics/firewall/pf_statistics/{section}', { section })
          )
          // The section's own entries: the answer has it as its only key.
          return toTree(answer[section])
        },
      }),
    ])
  ) as Record<StatisticsSection, DataSlice<StatisticsNode[], []>>

  return { sections }
})
