import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { ShaperStatisticsSchema } from '@shared/zod/firewall/shaper.dto'
import { shaperActivity, type ActivityNode } from '../activity'

/** What dummynet now runs, and what passed through it (`service/statistics`). */
export const useShaperStatusStore = defineStore('firewall/shaper/status', () => {
  const activity = dataSlice<ActivityNode[]>({
    loadFailed: msg('firewall.shaper.status.errors.load'),
    async fetch() {
      const { items } = ShaperStatisticsSchema.parse(
        await getJson('/trafficshaper/service/statistics')
      )
      return shaperActivity(items)
    },
  })

  return { activity }
})
