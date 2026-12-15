import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { i18next } from '@shared/i18n'
import { msg } from '@shared/i18n/message'
import {
  StatisticsPageSchema,
  type StatisticRow,
} from '@shared/zod/settings/logging/statistics.dto'

/** A counter's value: a number, or the firewall's text when it is not one. */
export type CounterValue = number | string

export interface Counter {
  /** As the firewall names it ("processed", "eps_last_1h"). */
  name: string
  value: CounterValue
}

/** One syslog-ng object (a source, a destination, ...) with its counters. */
export interface StatisticsObject {
  /** Identifies the object by its name, id and instance; the same after a refresh. */
  id: string
  /** The firewall's kind of object (`SourceName`). */
  type: string
  sourceId: string
  instance: string
  state: string
  /** Only remote destinations have one. */
  description: string
  /** What names it in a list: its description, else its id, instance or type, so never empty. */
  source: string
  /** By name. */
  counters: Counter[]
  /** Undefined when the object has no such counter: that is not 0. */
  processed: CounterValue | undefined
  dropped: CounterValue | undefined
}

// Upstream's own default. It runs syslog-ng-ctl for every page, and rows can move
// between two pages meanwhile, so one page should do.
const pageSize = 9999
/** A stop for a firewall that never says it is done. */
const maxPages = 100

/**
 * The object a row belongs to: syslog-ng's name, id and instance. Any of them
 * may be empty ("center" has no id, its two objects differ by instance), and
 * names, and even ids, repeat across objects, so it takes all three. JSON keeps
 * it unambiguous whatever the text holds.
 */
const objectId = (row: StatisticRow) =>
  JSON.stringify([row.SourceName, row.SourceId, row.SourceInstance])

const toValue = (text: string): CounterValue => {
  const value = Number(text)
  return text.trim() !== '' && Number.isFinite(value) ? value : text
}

let collator = new Intl.Collator()
const compareText = (a: string, b: string) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0)

/**
 * Groups the counter rows into one object each. Objects are sorted by what the
 * list shows first (their source, then their type), then by id so that equal
 * labels keep a fixed order.
 */
export function groupStatistics(rows: StatisticRow[]): StatisticsObject[] {
  collator = new Intl.Collator(i18next.language, { numeric: true, sensitivity: 'base' })
  const objects = new Map<string, StatisticsObject>()
  for (const row of rows) {
    const id = objectId(row)
    let object = objects.get(id)
    if (!object) {
      object = {
        id,
        type: row.SourceName,
        sourceId: row.SourceId,
        instance: row.SourceInstance,
        state: row.State,
        description: row.Description,
        source: row.Description || row.SourceId || row.SourceInstance || row.SourceName,
        counters: [],
        processed: undefined,
        dropped: undefined,
      }
      objects.set(id, object)
    }
    // The same counter twice is a repeated line (upstream keys rows by line): the first one stands.
    if (!object.counters.some(({ name }) => name === row.Type)) {
      object.counters.push({ name: row.Type, value: toValue(row.Number) })
    }
  }
  for (const object of objects.values()) {
    object.counters.sort((a, b) => compareText(a.name, b.name))
    object.processed = object.counters.find(({ name }) => name === 'processed')?.value
    object.dropped = object.counters.find(({ name }) => name === 'dropped')?.value
  }
  return [...objects.values()].sort(
    (a, b) =>
      compareText(a.source, b.source) || compareText(a.type, b.type) || compareText(a.id, b.id)
  )
}

/**
 * The statistics of the logging service (OPNsense\Syslog\Api\ServiceController,
 * `stats`). Read only, although it is a POST.
 *
 * Upstream bugs and quirks:
 * - It sorts after paging, so the sort parameter orders only a page: sorted here.
 * - This asks for pages of `pageSize` and goes on until it has `total` rows; `-1` would drop the last row.
 * - A row is one counter, and the three fields that name its object are all
 *   empty-able: see `objectId`.
 */
export const useSyslogStatisticsStore = defineStore('settings/logging/statistics', () => {
  /** The list has loaded at least once. */
  const isLoaded = ref(false)

  const list = listSlice<StatisticsObject>({
    loadFailed: msg('settings.logging.statistics.errors.load'),
    async fetch() {
      const rows = new Map<string, StatisticRow>()
      for (let current = 1; current <= maxPages; current++) {
        const page = StatisticsPageSchema.parse(
          await postSearch('/syslog/service/stats', { current, rowCount: pageSize })
        )
        for (const row of page.rows) rows.set(row['#'], row)
        // An empty page ends it too, should `total` count what a page cannot give.
        if (page.rows.length === 0 || rows.size >= page.total) break
      }
      isLoaded.value = true
      return groupStatistics([...rows.values()])
    },
  })

  return { list, isLoaded }
})
