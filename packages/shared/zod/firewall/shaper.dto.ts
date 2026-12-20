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

// `service/statistics`: dummynet's pipes, queues and the rules that feed them
// (`shaper stats`), in the order upstream shows them. A pipe comes before
// its queues; a queue carries the rules that send traffic to it, and the
// flows now active. A pipe's flows show on its "template" queue.

const count = z.number().catch(0)
const text = z.union([z.string(), z.number()]).transform(String).catch('')

const ShaperFlowSchema = z.looseObject({
  Prot: text,
  Source: text,
  Destination: text,
  pkt: count,
  bytes: count,
  drop_pkt: count,
  drop_bytes: count,
})
export type ShaperFlow = z.infer<typeof ShaperFlowSchema>

const ShaperRuleStatsSchema = z.looseObject({
  description: text,
  pkts: count,
  bytes: count,
  /** Seconds since the epoch; 0 for never. */
  accessed_epoch: count,
})

const ShaperStatsItemSchema = z.looseObject({
  /** "unknown" heads the queues of no pipe. */
  type: z.enum(['pipe', 'queue', 'unknown']).catch('unknown'),
  /** A pipe's number; a queue's as `<pipe>.<queue>`. */
  id: text,
  description: text,
  /** A pipe's bandwidth, e.g. "10.000 Mbit/s". */
  bw: text,
  /** A pipe's delay in ms, "0" for none. */
  delay: text,
  /** A queue's weight, and its other parameters. */
  weight: text,
  queue_params: text,
  flows: z.array(ShaperFlowSchema).catch([]),
  rules: z.array(ShaperRuleStatsSchema).catch([]),
})
export type ShaperStatsItem = z.infer<typeof ShaperStatsItemSchema>

/** Rejects "failed": the firewall answered, but could not read dummynet. */
export const ShaperStatisticsSchema = z.looseObject({
  status: z.literal('ok'),
  items: z.array(ShaperStatsItemSchema).catch([]),
})
