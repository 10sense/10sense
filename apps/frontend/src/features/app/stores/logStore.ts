import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { listSlice, type ListSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { LogSearchSchema, type LogRow } from '@shared/zod/diagnostics/log.dto'

export interface LogEntry {
  /** Its number in the file: unique while the file is not rotated. */
  id: string
  /** ms; NaN when the firewall gave none. */
  time: number
  /** The syslog severity by name, e.g. "Error". */
  severity: string
  process: string
  pid: string
  message: string
}

/** Syslog's severities by name, most severe first. */
export const SEVERITIES = [
  'Emergency',
  'Alert',
  'Critical',
  'Error',
  'Warning',
  'Notice',
  'Informational',
  'Debug',
] as const

/** The chip colour of a severity: errors and worse, warnings, the rest none. */
export function severityColor(name: string) {
  const rank = (SEVERITIES as readonly string[]).indexOf(name)
  return rank === -1 || rank > 4 ? undefined : rank === 4 ? 'warning' : 'error'
}

/** A row of the firewall's log as an entry. */
export function toEntry(row: LogRow): LogEntry {
  return {
    id: String(row.rnum),
    // The firewall's local time, read as the browser's: they agree in the usual case.
    time: Date.parse(row.timestamp),
    severity: row.severity,
    process: row.process_name,
    pid: row.pid,
    message: row.line.trim(),
  }
}

/** The entries of one log, and how many the file holds beyond those loaded. */
export interface Log {
  list: ListSlice<LogEntry>
  /** The entries in the file; more than `list.rows` when it holds over 5000. */
  total: number
}

/**
 * The log files of the firewall (Diagnostics LogController), one per scope of
 * a module, e.g. core/kea: the newest entries of each, as upstream's Log File
 * pages show them.
 */
export const useLogStore = defineStore('app/logs', () => {
  const logs = shallowReactive(new Map<string, Log>())

  /** The log of `scope` in `module`, created on first use. */
  function log(scope: string, module = 'core'): Log {
    const key = `${module}/${scope}`
    const known = logs.get(key)
    if (known) return known
    const entry: Log = shallowReactive({
      total: 0,
      list: listSlice<LogEntry>({
        loadFailed: msg('app.log.errors.load'),
        async fetch() {
          const answer = LogSearchSchema.parse(
            await postJson('/diagnostics/log/{module}/{scope}', {}, { module, scope })
          )
          entry.total = answer.total_rows
          return answer.rows.map(toEntry)
        },
      }),
    })
    logs.set(key, entry)
    return entry
  }

  return { log }
})
