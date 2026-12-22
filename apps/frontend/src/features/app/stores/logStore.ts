import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { createLoader } from '@/store/slices/loader'
import { msg, type Message } from '@shared/i18n/message'
import { LogSearchSchema, type LogRow } from '@shared/zod/diagnostics/log.dto'
import { PAGE, pageBefore, pageEnd, shiftOf, type LogPage } from './logWindow'

export interface LogEntry {
  /** Ours, kept while the entry is held; it rises from older to newer entries. */
  id: number
  /** ms; NaN when the firewall gave none. */
  time: number
  /** The syslog severity by name, e.g. "Error". */
  severity: string
  process: string
  pid: string
  message: string
}

export interface LogQuery {
  /** Entries whose line has all of these words. */
  search: string
  /** A syslog severity by name; '' for all. */
  severity: string
}

/** Whether there are entries before those held: `limit` when no more are loaded. */
export type LogReach = 'more' | 'start' | 'limit'

/** A part of one log, up to its newest entry, that grows at both ends. */
export interface Log {
  /** In display order: `rows[0]` is the oldest and the top row, the last the newest and the bottom row. */
  rows: LogEntry[]
  reach: LogReach
  loading: boolean
  /** Counts the answers to `load`: another one, and `rows` is another part of the log. */
  loads: number
  /** The log has no entries, whatever the query; null until the first answer. */
  readonly empty: boolean | null
  /** Why `load` failed. */
  error: Message[] | null
  /** Why the last `poll` failed; `rows` are as they were. */
  refreshError: Message[] | null
  /** Why the last `loadOlder` failed; `rows` are as they were. */
  olderError: Message[] | null
  /** `poll` cannot add the new entries, too many or in a log that was cleared: only `load` shows them. */
  behind: boolean
  /** Starts again at the newest entries that match; only the newest call may write state. */
  load(query: LogQuery): Promise<void>
  /** Adds the new entries at the end of `rows`, or loads what did not load yet. */
  poll(): Promise<void>
  /** Adds older entries at the start of `rows`. Resolves to how many. */
  loadOlder(): Promise<number>
}

/** A line as the firewall gave it, to join on, and its entry. */
interface Held {
  line: string
  entry: LogEntry
}

/** What `poll` asks for when the newest page does not reach the entries held. */
const CATCH_UP = 1000
/** `loadOlder` stops here, and `poll` at twice as many. */
const MAX_ROWS = 5000
/** As long as the firewall gives its script (ms): a rare word has it read the whole log. */
const SEARCH_TIMEOUT = 120_000
/** Pages `loadOlder` tries, when new entries have moved those it looks for. */
const TRIES = 10

const lineOf = (row: LogRow) =>
  JSON.stringify([row.timestamp, row.severity, row.process_name, row.pid, row.line])

/** A row of the firewall's log as an entry. */
export const toEntry = (row: LogRow, id: number): LogEntry => ({
  id,
  // The firewall's local time, read as the browser's: they agree in the usual case.
  time: Date.parse(row.timestamp),
  severity: row.severity,
  process: row.process_name,
  pid: row.pid,
  message: row.line.trim(),
})

function createLog(module: string, scope: string, process?: string): Log {
  let query: LogQuery = { search: '', severity: '' }
  /** Also the entries of other processes that `rows` leaves out. */
  let held: Held[] = []
  /**
   * How far back from the newest entry the oldest one held is: more than
   * `held.length` when entries came that no poll has added.
   */
  let depth = 0
  /** The next newer entry's id, and the oldest one's. */
  let nextId = 0
  let firstId = 0
  let polling: Promise<void> | null = null
  /** Of the query now: another one drops them. */
  let requests = new AbortController()

  /** A page of the entries that match, oldest first: the firewall gives the newest first. */
  async function fetchPage({ search, severity }: LogQuery, page: LogPage): Promise<LogRow[]> {
    // It cannot be asked for by process: the line has the name, but others may too.
    const words = [process, search.trim()].filter(Boolean).join(' ')
    const answer = LogSearchSchema.parse(
      await postJson(
        '/diagnostics/log/{module}/{scope}',
        {
          ...page,
          // The firewall's script takes a phrase that starts with a dash for an option of
          // its own, and fails.
          searchPhrase: words.startsWith('-') ? ` ${words}` : words,
          ...(severity && { severity: [severity] }),
        },
        { module, scope },
        { timeout: SEARCH_TIMEOUT, signal: requests.signal }
      )
    )
    return answer.rows.reverse()
  }

  const newer = (rows: LogRow[]): Held[] =>
    rows.map((row) => ({ line: lineOf(row), entry: toEntry(row, nextId++) }))
  function older(rows: LogRow[]): Held[] {
    firstId -= rows.length
    return rows.map((row, index) => ({ line: lineOf(row), entry: toEntry(row, firstId + index) }))
  }
  const shown = (part: Held[]) =>
    part.map(({ entry }) => entry).filter((entry) => !process || entry.process === process)
  const heldLines = () => held.map(({ line }) => line)

  const loader = createLoader<{ asked: LogQuery; rows: LogRow[] }, [LogQuery]>({
    state: () => state,
    hasAnswer: () => state.loads > 0,
    fetch: async (asked) => ({
      asked,
      rows: await fetchPage(asked, { rowCount: PAGE, current: 1 }),
    }),
    receive({ asked, rows }) {
      held = newer(rows)
      depth = held.length
      state.rows = shown(held)
      state.reach = rows.length < PAGE ? 'start' : 'more'
      state.filtered = !!asked.search.trim() || !!asked.severity
      state.refreshError = null
      state.olderError = null
      state.behind = false
      state.loads++
    },
    describeError: (error) => failure(error, msg('app.log.errors.load')),
  })

  async function addNewer() {
    const { loads } = state
    const asked = query
    try {
      for (const rowCount of [PAGE, CATCH_UP]) {
        const rows = await fetchPage(asked, { rowCount, current: 1 })
        if (loads !== state.loads || state.loading) return
        const shift = shiftOf(heldLines(), rows.map(lineOf))
        if (shift !== null) {
          const added = newer(rows.slice(held.length - shift))
          held = [...held, ...added]
          depth = held.length
          const entries = shown(added)
          if (entries.length > 0) state.rows = [...state.rows, ...entries]
          state.refreshError = null
          return
        }
        // The whole log, without the entries held: it was cleared, and may be empty.
        if (rows.length < rowCount) break
      }
      state.refreshError = null
      state.behind = true
    } catch (error) {
      if (loads !== state.loads || state.loading) return
      state.refreshError = failure(error, msg('app.log.errors.refresh'))
    }
  }

  const state: Log & { filtered: boolean } = shallowReactive({
    rows: [] as LogEntry[],
    reach: 'more' as LogReach,
    loading: false,
    loads: 0,
    /** `rows` are the answer to a search or a severity. */
    filtered: false,
    get empty(): boolean | null {
      if (state.loads === 0) return null
      return state.rows.length === 0 && state.reach === 'start' && !state.filtered
    },
    error: null as Message[] | null,
    refreshError: null as Message[] | null,
    olderError: null as Message[] | null,
    behind: false,

    load(next: LogQuery) {
      query = next
      requests.abort()
      requests = new AbortController()
      return loader.load(next)
    },

    async poll() {
      if (state.loading) return
      if (held.length === 0 || state.error) return loader.loadQuietly(query)
      if (state.behind) return
      if (held.length >= 2 * MAX_ROWS) {
        state.behind = true
        return
      }
      polling ??= addNewer().finally(() => (polling = null))
      await polling
    },

    async loadOlder() {
      // `query` is of the entries to come, not of those held.
      if (state.loading || state.error) return 0
      const { loads } = state
      const asked = query
      const stale = () => loads !== state.loads || state.loading
      state.olderError = null
      let size = PAGE
      try {
        for (let tries = 0; tries < TRIES; tries++) {
          if (held.length >= MAX_ROWS) {
            state.reach = 'limit'
            return 0
          }
          const page = pageBefore(depth, size)
          const rows = await fetchPage(asked, page)
          if (stale()) return 0
          const isLast = rows.length < page.rowCount
          const shift = shiftOf(rows.map(lineOf), heldLines())
          if (shift === null && isLast) {
            // The entries held are no longer in the log, e.g. it was cleared.
            depth = held.length
            break
          }
          depth = pageEnd(page)
          // All newer than those held: many came that no poll has added.
          if (shift === null) size = Math.min(2 * size, CATCH_UP)
          if (isLast) state.reach = 'start'
          if (shift !== null && shift > 0) {
            const added = older(rows.slice(0, shift))
            held = [...added, ...held]
            const entries = shown(added)
            if (entries.length > 0) state.rows = [...entries, ...state.rows]
            // None when they were all of other processes: there may still be older ones.
            return entries.length
          }
          if (isLast) return 0
        }
        // Another try goes on from `depth`.
        state.olderError = [msg('app.log.errors.older')]
      } catch (error) {
        if (!stale()) state.olderError = failure(error, msg('app.log.errors.older'))
      }
      return 0
    },
  })
  return state
}

/**
 * The log files of the firewall (Diagnostics LogController), one per scope of
 * a module, e.g. core/kea, or the entries of one process in it.
 */
export const useLogStore = defineStore('app/logs', () => {
  const logs = new Map<string, Log>()

  /** The log of `scope` in `module`, of `process` only when given; created on first use. */
  function log(scope: string, module = 'core', process?: string): Log {
    const key = [module, scope, process].join('/')
    const known = logs.get(key)
    if (known) return known
    const entry = createLog(module, scope, process)
    logs.set(key, entry)
    return entry
  }

  return { log }
})
