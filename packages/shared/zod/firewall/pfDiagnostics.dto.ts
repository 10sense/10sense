import { z } from 'zod'

// pf's states, sessions and statistics (Diagnostics FirewallController). The
// spec types none of these answers: the shapes are the firewall's.

const text = z.string().catch('')
/** An address or a port pf leaves out, e.g. the NAT of a state without one. */
const part = z.union([z.string(), z.number()]).nullable().optional().catch(null)

/** `pf_states`: how many states pf keeps, and how many it may. */
export const PfStatesCountSchema = z.looseObject({
  current: z.coerce.number().catch(0),
  limit: z.coerce.number().catch(0),
})

/** `list_rule_ids`: the running rules' labels and descriptions; the same description may recur. */
export const RuleIdsSchema = z.looseObject({
  items: z.array(z.looseObject({ id: z.string(), descr: text })).catch([]),
})

/**
 * `query_states`: a page of pf's states; `total` counts all that match. `id`
 * is the state's id and its creator's, as "id/creator". `label` is the rule's,
 * `descr` its description; both empty for a state without a labelled rule.
 */
export const StatesSchema = z.looseObject({
  total: z.number().catch(0),
  rows: z.array(
    z.looseObject({
      id: z.string(),
      label: text,
      descr: text,
      interface: text,
      direction: text,
      proto: text,
      src_addr: part,
      src_port: part,
      nat_addr: part,
      nat_port: part,
      dst_addr: part,
      dst_port: part,
      gateway: part,
      state: text,
    })
  ),
})
export type StateRow = z.infer<typeof StatesSchema>['rows'][number]

/** `kill_states`: "ok" and how many states went; "failed" without a search or rule. */
export const KillStatesSchema = z.looseObject({
  result: z.string(),
  dropped_states: z.number().optional(),
})

const count = z.number().catch(0)

/**
 * `query_pf_top`: a page of pf's sessions, as pftop shows them; `total` counts
 * all that match. `label` and `descr` are the rule's, absent for a rule
 * without a label. Ages and expiries are in seconds.
 */
export const SessionsSchema = z.looseObject({
  total: z.number().catch(0),
  rows: z.array(
    z.looseObject({
      dir: text,
      proto: text,
      src_addr: part,
      src_port: part,
      gw_addr: part,
      gw_port: part,
      dst_addr: part,
      dst_port: part,
      state: text,
      age: count,
      expire: count,
      pkts: count,
      bytes: count,
      avg: count,
      label: text.optional().catch(''),
      descr: text.optional().catch(''),
    })
  ),
})

/**
 * `pf_statistics/{section}`: the section under its own name, e.g. `{ info: … }`;
 * the rest is pfctl's, names and values nested as deep as it goes.
 */
export const StatisticsSchema = z.record(z.string(), z.unknown())
