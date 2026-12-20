import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { FirewallLogStatsSchema, type FirewallLogStat } from '@shared/zod/firewall/log.dto'

/** What the filter log can be counted by, as upstream's Overview tabs, in their order. */
export const logGroupings = [
  'action',
  'interface',
  'protoname',
  'src',
  'dst',
  'srcport',
  'dstport',
] as const
export type LogGrouping = (typeof logGroupings)[number]

/** Upstream's Firewall › Log Files › Overview: the filter log counted by one field. */
export const useLogOverviewStore = defineStore('firewall/log-files/overview', () => {
  const counts = dataSlice<FirewallLogStat[], [group: LogGrouping]>({
    loadFailed: msg('firewall.log_files.overview.errors.load'),
    async fetch(group) {
      return FirewallLogStatsSchema.parse(
        await getJson('/diagnostics/firewall/stats', undefined, { group_by: group })
      )
    },
  })

  return { counts }
})
