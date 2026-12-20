import { z } from 'zod'

// Traffic shaper (TrafficShaper SettingsController): `search_pipes`,
// `search_queues` and `search_rules` list every field as a string, an option
// field's label as `%<field>` (a queue's pipe, a rule's target: the
// description of the pipe or queue).

export const ShaperSearchSchema = z.looseObject({
  rows: z.array(z.object({ uuid: z.string() }).catchall(z.string().catch(''))),
})
export type ShaperSearchRow = z.infer<typeof ShaperSearchSchema>['rows'][number]

/** `toggle_pipe`, `toggle_queue`, `toggle_rule`: "Enabled", "Disabled", or "failed". */
export const ShaperToggleSchema = z.looseObject({ result: z.string() })

/** `service/flushreload`: what ipfw answered, e.g. "OK". */
export const ShaperFlushSchema = z.looseObject({ status: z.string() })
