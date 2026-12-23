import { z } from 'zod'

// Firewall schedules (ScheduleController, from OPNsense 27.1). A schedule's
// time ranges are a nested array: the search flattens it into the row's keys.

const listed = z.string().catch('')

/**
 * schedule/search_item: model values as strings. A time range's are in keys
 * of the row, `timerange.<uuid>.<field>` (see `scheduleRangeRows`).
 */
export const ScheduleSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      /** The firewall applies rules with this schedule now: always, without time ranges. */
      active: listed,
      name: listed,
      descr: listed,
    })
  ),
})
export type ScheduleSearchRow = z.infer<typeof ScheduleSearchSchema>['rows'][number]

const ScheduleRangeRowSchema = z.looseObject({
  /** Weekdays from 1, Monday, to 7, joined by commas; empty for a range on dates. */
  position: listed,
  /** Dates in every year as MM/DD, joined by commas. */
  dates: listed,
  /** HH:MM. */
  start_time: listed,
  stop_time: listed,
  rangedescr: listed,
})
export type ScheduleRangeRow = z.infer<typeof ScheduleRangeRowSchema> & { uuid: string }

/** The time ranges in a search row's keys, in the firewall's order. */
export function scheduleRangeRows(row: ScheduleSearchRow): ScheduleRangeRow[] {
  const ranges = new Map<string, Record<string, unknown>>()
  for (const [key, value] of Object.entries(row)) {
    // `%timerange.…` are the same fields as the firewall describes them.
    const [, uuid, field] = /^timerange\.([^.]+)\.(\w+)$/.exec(key) ?? []
    if (!uuid || !field) continue
    ranges.set(uuid, { ...ranges.get(uuid), [field]: value })
  }
  return [...ranges].map(([uuid, fields]) => ({ ...ScheduleRangeRowSchema.parse(fields), uuid }))
}
