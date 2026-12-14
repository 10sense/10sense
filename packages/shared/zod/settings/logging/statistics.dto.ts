import { z } from 'zod'

// OPNsense\Syslog\Api\ServiceController::statsAction: one row per syslog-ng
// counter, answered as a bootgrid page (`total`, `rowCount`, `current`, `rows`).
// Every value is a string. A line of `syslog stats` is `SourceName;SourceId;
// SourceInstance;State;Type;Number`; the row's `#` is the md5 of that line.

export const StatisticRowSchema = z.looseObject({
  '#': z.string(),
  /** The kind of object: "source", "destination", "dst.program", "global", "center", a host name. */
  SourceName: z.string(),
  /** May be empty ("center" has none). */
  SourceId: z.string(),
  /** May be empty. */
  SourceInstance: z.string(),
  /** "a" (active) in every capture. */
  State: z.string(),
  /** The counter: "processed", "dropped", "queued", ... */
  Type: z.string(),
  /** The counter's value, an integer in a string. */
  Number: z.string(),
  /** The description of a remote destination; "" for everything else. */
  Description: z.string(),
})
export type StatisticRow = z.infer<typeof StatisticRowSchema>

export const StatisticsPageSchema = z.looseObject({
  /** All rows, not the page's. */
  total: z.number(),
  rows: z.array(StatisticRowSchema),
})
