import { defineStore } from 'pinia'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { dayEnd, dayStart } from './insightDetails'

export interface InsightExport {
  collection: string
  resolution: string
  /** Dates, as yyyy-MM-dd. */
  from: string
  to: string
}

/** Downloads a collection as CSV (NetworkinsightController, `export`). */
export const useInsightExportStore = defineStore('reporting/insight/export', () => {
  const download = actionSlice<[options: InsightExport]>({
    failed: msg('reporting.insight.export.failed'),
    failure: downloadFailure,
    async run({ collection, resolution, from, to }) {
      await downloadFile(
        '/diagnostics/networkinsight/export/{provider}/{from_date}/{to_date}/{resolution}',
        {
          provider: collection,
          from_date: String(dayStart(from)),
          to_date: String(dayEnd(to)),
          resolution,
        },
        { fallbackName: `${collection}.csv`, timeout: 300_000 }
      )
    },
  })
  return { download }
})
