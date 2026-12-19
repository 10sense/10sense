import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import {
  AlertInfoSchema,
  AlertLogsSchema,
  AlertQuerySchema,
  type AlertRecord,
} from '@shared/zod/services/ids.dto'
import { firewallTime } from '../time'
import { pagedSlice, type PageQuery } from '@/store/slices'

export interface Alert {
  /** `<position>` in the current log, `<position>.<log number>` in a rotated one. */
  id: string
  /** In milliseconds. */
  time: number | null
  /** "allowed" or "blocked", as Suricata says. */
  action: string
  /** The interface's device, e.g. "vtnet1"; IPS mode marks it with "^", removed here. */
  device: string
  protocol: string
  source: string
  sourcePort: string
  destination: string
  destinationPort: string
  /** The signature's message. */
  message: string
  sid: string
}

/** An alert's own details, for its drawer: firewall text, by upstream's labels. */
export interface AlertDetail extends Alert {
  /** HTTP and TLS fields, when Suricata logged them. */
  http: Record<string, string>
  tls: Record<string, string>
  payload: string
}

/** An alert log: the current one, then rotated ones. */
export interface AlertLog {
  /** The rotated log's number; '' for the current one. */
  id: string
  filename: string
  /** The newest alert's time. */
  modified: number | null
}

const str = (value: unknown) =>
  value === undefined || value === null ? '' : typeof value === 'string' ? value : String(value)

function strings(node: Record<string, unknown> | undefined): Record<string, string> {
  return Object.fromEntries(
    Object.entries(node ?? {})
      .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
      .map(([key, value]) => [key, str(value)])
  )
}

/** Suricata's ISO time, e.g. "2026-12-11T09:14:02.123456+0100". */
function timeOf(text: string): number | null {
  // Date does not read microseconds, nor an offset without a colon everywhere.
  const iso = text.replace(/(\.\d{3})\d*/, '$1').replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  const time = new Date(iso).getTime()
  return Number.isNaN(time) ? null : time
}

function alertOf(row: AlertRecord): Alert {
  const fileid = str(row.fileid)
  return {
    id: fileid ? `${row.filepos}.${fileid}` : String(row.filepos),
    time: timeOf(row.timestamp),
    action: row.alert_action,
    device: str(row.in_iface).trim().replace('^', ''),
    protocol: str(row.proto),
    source: str(row.src_ip),
    sourcePort: str(row.src_port),
    destination: str(row.dest_ip),
    destinationPort: str(row.dest_port),
    message: row.alert,
    sid: str(row.alert_sid),
  }
}

/** The position and log of an alert's id. */
export function alertKey(id: string): { filepos: string; fileid: string } {
  const [filepos = '', fileid = ''] = id.split('.')
  return { filepos, fileid }
}

/** What the toolbar asks for, besides the page. */
export interface AlertFilters {
  search: string
  /** "allowed", "blocked", or '' for both. */
  action: string
  /** The log to read: '' for the current one, else a rotated log's number. */
  log: string
}

/**
 * Suricata's alerts (ServiceController `query_alerts`, `*_alert_*`): newest
 * first, paged by the firewall, which reads the log until the page is full.
 *
 * Upstream's query stops counting one alert past the page, so `total` only says
 * whether there is a next page; and a page's first alert repeats the previous
 * page's last (an off-by-one in queryAlertLog.py's offset check).
 */
export const useIdsAlertsStore = defineStore('services/ids/alerts', () => {
  const filters = reactive<AlertFilters>({ search: '', action: '', log: '' })

  const list = pagedSlice<Alert>({
    loadFailed: msg('services.intrusion_detection.alerts.errors.load'),
    async fetch(query: PageQuery) {
      // Every word must be found in the message, action or addresses: the
      // action filter is one more word.
      const searchPhrase = [filters.search.trim(), filters.action].filter(Boolean).join(' ')
      const response = AlertQuerySchema.parse(
        await postJson('/ids/service/query_alerts', {
          current: query.page,
          rowCount: query.itemsPerPage,
          searchPhrase,
          ...(filters.log ? { fileid: filters.log } : {}),
        })
      )
      if (Array.isArray(response)) return { rows: [], total: 0 }
      return { rows: response.rows.map(alertOf), total: response.total }
    },
  })

  const logs = dataSlice<AlertLog[]>({
    loadFailed: msg('services.intrusion_detection.alerts.errors.logs'),
    async fetch() {
      return AlertLogsSchema.parse(await getJson('/ids/service/get_alert_logs')).map((log) => ({
        id: log.sequence === null || log.sequence === undefined ? '' : String(log.sequence),
        filename: log.filename,
        modified: firewallTime(log.modified),
      }))
    },
  })

  /** Empties the current log, or removes a rotated one (upstream's "Delete Alert Log"). */
  const dropLog = actionSlice<[filename: string]>({
    failed: () => msg('services.intrusion_detection.alerts.errors.drop_log'),
    done: () => msg('services.intrusion_detection.alerts.notify.dropped_log'),
    async run(filename) {
      const response = await postJson('/ids/service/drop_alert_log', { filename })
      if (StatusResultSchema.parse(response).status !== 'ok') return []
      filters.log = ''
      await Promise.all([logs.load(), list.reload()])
    },
  })

  /** One alert, for its drawer: null when it is no longer in its log. */
  const detail = dataSlice<AlertDetail | null, [id: string]>({
    loadFailed: msg('services.intrusion_detection.alerts.errors.load_one'),
    async fetch(id) {
      const { filepos, fileid } = alertKey(id)
      const response = AlertInfoSchema.parse(
        fileid
          ? await getJson('/ids/service/get_alert_info/{alertId}/{fileid}', {
              alertId: filepos,
              fileid,
            })
          : await getJson('/ids/service/get_alert_info/{alertId}', { alertId: filepos })
      )
      if (Array.isArray(response)) return null
      return {
        ...alertOf(response),
        http: strings(response.http),
        tls: strings(response.tls),
        payload: response.payload_printable ?? '',
      }
    },
  })

  return { filters, list, logs, dropLog, detail }
})
