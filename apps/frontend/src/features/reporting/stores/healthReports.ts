import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { HealthReportsSchema } from '@shared/zod/reporting/health.dto'

export interface HealthReport {
  /** The name of its file without the extension: "lan-traffic". */
  id: string
  filename: string
  /** "traffic", "system", ... */
  category: string
}

export interface HealthSubject {
  /** "lan" */
  id: string
  /** The interface's name, where it is one. */
  name: string
}

/** The category in a report's file name, as upstream's listReports.py reads it. */
export function categoryOf(id: string): string {
  if (!id.includes('-')) return 'services'
  return id.startsWith('system-') ? 'system' : id.slice(id.lastIndexOf('-') + 1)
}

/** The reports that the firewall collects (SystemhealthController, `get_rrd_list` and `del_rrd`). */
export const useHealthReportsStore = defineStore('reporting/health/reports', () => {
  const isLoaded = ref(false)
  const subjects = ref<Record<string, HealthSubject[]>>({})

  const list = listSlice<HealthReport>({
    loadFailed: msg('reporting.health.errors.load_reports'),
    async fetch() {
      const { data, files, interfaces } = HealthReportsSchema.parse(
        await getJson('/diagnostics/systemhealth/get_rrd_list')
      )
      subjects.value = Object.fromEntries(
        Object.entries(data).map(([category, ids]) => [
          category,
          ids.map((id) => ({ id, name: interfaces[id]?.descr ?? id })),
        ])
      )
      isLoaded.value = true
      return files.map(({ key, filename }) => ({ id: key, filename, category: categoryOf(key) }))
    },
  })

  const categories = computed(() => Object.keys(subjects.value))

  const removal = actionSlice<[report: HealthReport]>({
    failed: ({ id }) => msg('reporting.health.reports.remove.failed', { name: id }),
    done: ({ id }) => msg('reporting.health.reports.remove.done', { name: id }),
    async run({ filename }) {
      const response = await postJson(
        '/diagnostics/systemhealth/del_rrd/{report}',
        {},
        {
          report: filename,
        }
      )
      // Refused, and the answer gives no reason.
      if (StatusResultSchema.parse(response).status !== 'OK') return []
      await list.load()
    },
  })

  /** Erases all of them. */
  const reset = actionSlice<[]>({
    failed: msg('reporting.health.reset.failed'),
    done: msg('reporting.health.reset.done'),
    async run() {
      const response = await postJson('/diagnostics/systemhealth/del_rrd')
      if (StatusResultSchema.parse(response).status !== 'OK') return []
      await list.load()
    },
  })

  return { list, isLoaded, subjects, categories, removal, reset }
})
