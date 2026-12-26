import { z } from 'zod'

// The log files (OPNsense\Diagnostics\Api\LogController, `system diag log`):
// `/diagnostics/log/<module>/<scope>`, e.g. core/kea.

const text = z.string().catch('')

/**
 * One entry, newest first. `timestamp` is the firewall's local time without a
 * zone (`2026-12-10T21:14:47`); `severity` the syslog severity by name
 * ("Error", "Notice", ...); `rnum` its number counted back from the newest line,
 * which changes with every new one.
 */
const LogRow = z.looseObject({
  timestamp: text,
  severity: text,
  process_name: text,
  pid: text,
  rnum: z.coerce.number().catch(0),
  line: text,
})
export type LogRow = z.infer<typeof LogRow>

/**
 * A page of the entries, newest first. `total_rows` is not how many there are: the
 * firewall stops counting one entry past the page.
 */
export const LogSearchSchema = z.looseObject({
  rows: z.array(LogRow),
  total_rows: z.coerce.number().catch(0),
})
