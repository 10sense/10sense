import { i18next } from '@shared/i18n'
import type { Option } from '@shared/zod/common.dto'

// Days of a time range as text: consecutive ones shortened ("Mon – Fri",
// "Dec 25 – 26"), in the app's language.

/** The year the dates of every year are shown in: one with a 29 February. */
export const LEAP_YEAR = 2000

/** 3 January 2000 was a Monday. */
const weekday = (day: number) => new Date(LEAP_YEAR, 0, 2 + day)

/** A date of every year (MM/DD) as a `Date` in `LEAP_YEAR`, and back. */
export function toDate(date: string): Date {
  const [month = 1, day = 1] = date.split('/').map(Number)
  return new Date(LEAP_YEAR, month - 1, day)
}
export const fromDate = (date: Date) =>
  [date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('/')

function daysAsText(days: Date[], format: Intl.DateTimeFormatOptions): string {
  const runs: [first: Date, last: Date][] = []
  for (const day of days) {
    const run = runs.at(-1)
    const next = run && new Date(LEAP_YEAR, run[1].getMonth(), run[1].getDate() + 1)
    if (run && next?.getTime() === day.getTime()) run[1] = day
    else runs.push([day, day])
  }
  const text = new Intl.DateTimeFormat(i18next.language, format)
  return runs
    .map(([first, last]) => (first === last ? text.format(first) : text.formatRange(first, last)))
    .join(', ')
}

/** Weekdays, from 1, Monday, to 7. */
export const weekdaysText = (days: readonly number[]) =>
  daysAsText([...days].sort((a, b) => a - b).map(weekday), { weekday: 'short' })

/** Dates of every year, as MM/DD. */
export const datesText = (dates: readonly string[]) =>
  daysAsText([...dates].sort().map(toDate), { month: 'short', day: 'numeric' })

/** The times (HH:MM) at which a range that starts then can stop: later that day. */
export const stopOptions = (times: readonly Option[], start: string) =>
  times.filter(({ value }) => value > start)

/** The times a range can start at: all that leave a time to stop at. */
export const startOptions = (times: readonly Option[]) =>
  times.filter(({ value }) => stopOptions(times, value).length > 0)
