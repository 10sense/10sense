import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusReportSchema, StatusXmlSchema } from '@shared/zod/services/monit.dto'

/** A service as Monit reports it; its texts are Monit's, verbatim. */
export interface MonitStatus {
  name: string
  /** Monit's name of the type, e.g. "System", "Filesystem", "Remote Host". */
  type: string
  /** e.g. "OK", "Does not exist". */
  status: string
  /** e.g. "Monitored", "Not monitored", "Initializing". */
  monitoring: string
  /** When Monit last checked it, in ms; null when it has not. */
  collected: number | null
  /** Every other line of the report, e.g. load average, space usage. */
  details: { label: string; value: string }[]
}

export interface MonitReport {
  /** Monit answered; when it did not, `services` is empty. */
  running: boolean
  services: MonitStatus[]
}

/** Monit's text report as the firewall wraps it: HTML tags and terminal colours removed. */
function plain(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // eslint-disable-next-line no-control-regex
  return (doc.body.textContent ?? '').replace(/\x1b\[[0-9;]*m/g, '')
}

/**
 * Reads Monit's text report (`monit status`): a block per service, headed
 * `<Type> '<name>'`, with a line per value, its label and value apart by two
 * spaces or more. The first block, "Monit <version> uptime: …", is Monit's own.
 */
export function parseReport(html: string): MonitStatus[] {
  const services: MonitStatus[] = []
  for (const block of plain(html).split(/\n\s*\n/)) {
    const [head = '', ...lines] = block.split('\n').filter((line) => line.trim())
    const title = /^(\S.*?) '(.*)'\s*$/.exec(head)
    if (!title) continue
    const rows = lines
      .map((line) => /^\s*(\S.*?)\s{2,}(.*?)\s*$/.exec(line))
      .filter((match): match is RegExpExecArray => match !== null)
      .map(([, label = '', value = '']) => ({ label, value }))
    const take = (label: string) => rows.find((row) => row.label === label)?.value ?? ''
    services.push({
      type: title[1] ?? '',
      name: title[2] ?? '',
      status: take('status'),
      monitoring: take('monitoring status'),
      // The report's time has no time zone: see `collectedTimes`.
      collected: null,
      details: rows.filter(
        (row) => !['status', 'monitoring status', 'data collected'].includes(row.label)
      ),
    })
  }
  return services
}

/** When Monit last checked each service, by name, in ms (the XML report's `collected_sec`). */
export function collectedTimes(xml: unknown): Map<string, number> {
  const { status } = StatusXmlSchema.parse(xml)
  return new Map(
    status.service
      .filter(({ collected_sec }) => Number(collected_sec) > 0)
      .map(({ name, collected_sec }) => [name, Number(collected_sec) * 1000])
  )
}

/**
 * What Monit checks now (StatusController `get/text`, upstream's Status page).
 * The firewall asks Monit over its socket, which fails while Monit does not run.
 */
export const useMonitStatusStore = defineStore('services/monit/status', () => {
  const report = dataSlice<MonitReport>({
    loadFailed: msg('services.monit.status.errors.load'),
    async fetch() {
      const [report, xml] = await Promise.all([
        getJson('/monit/status/get/{format}', { format: 'text' }),
        getJson('/monit/status/get/{format}', { format: 'xml' }),
      ])
      const { result, status } = StatusReportSchema.parse(report)
      if (result !== 'ok') return { running: false, services: [] }
      const times = collectedTimes(xml)
      return {
        running: true,
        services: parseReport(status).map((service) => ({
          ...service,
          collected: times.get(service.name) ?? null,
        })),
      }
    },
  })

  const rows = computed(() => report.data?.services ?? [])
  /** null until Monit's first answer. */
  const empty = computed(() => (report.data ? rows.value.length === 0 : null))

  return { report, rows, empty }
})
