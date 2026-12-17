import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { HealthReportSchema } from '@shared/zod/reporting/health.dto'
import { useHealthReportsStore } from './healthReports'

export interface HealthSeries {
  name: string
  /** The firewall's text, or ''. */
  unit: string
  values: (number | null)[]
}

export interface HealthChart {
  /** The firewall's text, or ''. */
  label: string
  /** In milliseconds. */
  times: number[]
  series: HealthSeries[]
}

export interface HealthGraph {
  category: string
  subject: string
  charts: HealthChart[]
}

/** The parameter of a report in the API: "lan-traffic", "processor-system". */
const reportName = (category: string, subject: string) => `${subject}-${category}`

/** What a firewall before 26.7, which names no axes, has on one scale with something else. */
const otherScale = ['loss', 'pfrate', 'processes']

/** One chart per axis: upstream draws two on top of each other. */
export function healthCharts(response: unknown): HealthChart[] {
  const report = HealthReportSchema.parse(response)
  const { axis_labels = {}, field_axes, field_scales = {}, field_units = {} } = report
  const yLabel = report['y-axis_label']

  const isOther = (key: string) => !field_axes && otherScale.includes(key)
  const axes = new Map<string, typeof report.set>()
  for (const series of report.set) {
    // Upstream keeps fields without any value, too.
    if (series.values.length === 0) continue
    const axis = field_axes?.[series.key] ?? (isOther(series.key) ? 'y1' : 'y')
    axes.set(axis, [...(axes.get(axis) ?? []), series])
  }
  return [...axes]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([axis, all]) => {
      // Not all of them start at the same time.
      const times = [...new Set(all.flatMap(({ values }) => values.map(([time]) => time)))].sort(
        (a, b) => a - b
      )
      return {
        // Upstream's label for both scales says nothing about one of them.
        label:
          axis_labels[axis] ??
          (axes.size > 1
            ? all.map(({ key }) => key).join(', ')
            : typeof yLabel === 'string'
              ? yLabel
              : ''),
        times,
        series: all.map(({ key, values }) => {
          const scale = Number(field_scales[key] ?? 1) || 1
          const at = new Map(values)
          return {
            name: key,
            unit: field_units[key] ?? '',
            values: times.map((time) => {
              const value = at.get(time) ?? null
              return value === null ? null : value * scale
            }),
          }
        }),
      }
    })
}

/** The most asked for categories first; the others follow. */
const categoryOrder = ['system', 'traffic', 'packets', 'quality']
const rank = (category: string) =>
  categoryOrder.includes(category) ? categoryOrder.indexOf(category) : 99

/**
 * What a report holds (SystemhealthController, `get_system_health`), and the
 * report shown: the graphs tab picks it, its Export button exports it.
 */
export const useHealthGraphStore = defineStore('reporting/health/graph', () => {
  const reports = useHealthReportsStore()

  /** The categories with a report. */
  const categories = computed(() =>
    reports.categories
      .filter((id) => reports.subjects[id]?.length)
      .sort((a, b) => rank(a) - rank(b))
  )
  const pickedCategory = ref('')
  /** The category picked, or else the first; '' while there is none. */
  const category = computed({
    get: () =>
      categories.value.includes(pickedCategory.value)
        ? pickedCategory.value
        : (categories.value[0] ?? ''),
    set: (value: string) => (pickedCategory.value = value),
  })

  /** The reports of the category. */
  const subjects = computed(() => reports.subjects[category.value] ?? [])
  const pickedSubject = ref('')
  /** The subject picked, or else the first; '' while there is none. */
  const subject = computed({
    get: () =>
      subjects.value.some(({ id }) => id === pickedSubject.value)
        ? pickedSubject.value
        : (subjects.value[0]?.id ?? ''),
    set: (value: string) => (pickedSubject.value = value),
  })

  /** The level of detail: '0' (a minute) to '3' (a day). */
  const detail = ref('0')

  const graph = dataSlice<HealthGraph, [category: string, subject: string, detail: string]>({
    loadFailed: msg('reporting.health.errors.load_graph'),
    async fetch(category, subject, detail) {
      const response = await getJson('/diagnostics/systemhealth/get_system_health/{rrd}/{detail}', {
        rrd: reportName(category, subject),
        detail,
      })
      return { category, subject, charts: healthCharts(response) }
    },
  })

  /** When a report was last updated, in milliseconds; null when that is unknown. */
  const updated = dataSlice<
    { reportId: string; time: number | null },
    [reportId: string, category: string]
  >({
    loadFailed: msg('reporting.health.errors.load_report'),
    async fetch(reportId, category) {
      const subject =
        category === 'system'
          ? reportId.slice('system-'.length)
          : category === 'services'
            ? reportId
            : reportId.slice(0, -(category.length + 1))
      // Without a level of detail there are no values in it.
      const { lastupdate } = HealthReportSchema.parse(
        await getJson('/diagnostics/systemhealth/get_system_health/{rrd}', {
          rrd: reportName(category, subject),
        })
      )
      return { reportId, time: lastupdate ? lastupdate * 1000 : null }
    },
  })

  const exportCsv = actionSlice<[category: string, subject: string, detail: string]>({
    failed: msg('reporting.health.export.failed'),
    failure: downloadFailure,
    async run(category, subject, detail) {
      const rrd = reportName(category, subject)
      await downloadFile(
        '/diagnostics/systemhealth/export_as_csv/{rrd}/{detail}',
        { rrd, detail },
        { fallbackName: `${rrd}.csv`, timeout: 60_000 }
      )
    },
  })

  return { categories, category, subjects, subject, detail, graph, updated, exportCsv }
})
