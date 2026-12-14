import { z } from 'zod'

// OPNsense\Diagnostics\Api\ActivityController::getActivityAction answers what
// scripts/system/activity.py prints (`top -aHSTn -d2`, the second display, which
// is why it takes about two seconds): the summary lines of `top` and one record
// per thread. Every value is the text `top` printed, copied by position.
//
// The script's quirks:
// - `PID` comes from `procstat`, run before `top`: a thread that started in
//   between has none and gets "" (and one that ended in between is still listed).
// - A row with fewer columns than the header makes the script fail, and the
//   controller then answers `null` (not parsed here: the store reports a failure).
// - `C` starts as "0" and is overwritten by top's own `C` column.
// - `COMMAND` is the rest of the line, so it can hold spaces, but top cuts it
//   short itself ("[intr{irq32:").
//
// Only `THR` (the thread id, unique in the capture) is required: the tab is
// meaningless without a row key. The rest is optional because the capture is
// the only evidence for it.

const text = z.string().default('')

export const ThreadSchema = z.looseObject({
  THR: z.string(),
  PID: text,
  USERNAME: text,
  /** "98.20%": top's `WCPU`, the weighted CPU use. */
  WCPU: text,
  COMMAND: text,
  PRI: text,
  /** Also holds "-" and, for the idle threads, "ki31". */
  NICE: text,
  SIZE: text,
  RES: text,
  STATE: text,
  /** The CPU core. */
  C: text,
  TIME: text,
})
export type Thread = z.infer<typeof ThreadSchema>

export const ActivitySchema = z.looseObject({
  /** The header lines of `top`, in order; the last ones are indented. */
  headers: z.array(z.string()).default([]),
  details: z.array(ThreadSchema).default([]),
})
