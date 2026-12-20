import { z } from 'zod'
import { phpRecord } from '../common.dto'

// The firewall's filter log (Diagnostics FirewallController).

/**
 * `stats?group_by=<field>`: the newest 5000 entries counted by one of their
 * fields, the 10 most common first, then "other" for the rest. A label is
 * the field's value (an interface's description); a port comes as a number.
 */
export const FirewallLogStatsSchema = z.array(
  z.looseObject({
    label: z.union([z.string(), z.number()]).transform(String),
    value: z.number(),
  })
)
export type FirewallLogStat = z.infer<typeof FirewallLogStatsSchema>[number]

/**
 * `log?limit=&digest=`: filter log entries, newest first. Their fields depend
 * on the packet (`__spec__` names them): IPv4 or IPv6, and TCP, UDP or CARP
 * add their own. `__digest__` identifies an entry; asked for with `digest`,
 * the log is read back to that entry, which comes last.
 */
export const FirewallLogEntrySchema = z
  .object({ __digest__: z.string(), __timestamp__: z.string().catch('') })
  .catchall(z.unknown())
export const FirewallLogSchema = z.array(FirewallLogEntrySchema)
export type FirewallLogEntry = z.infer<typeof FirewallLogEntrySchema>

/** `diagnostics/interface/get_interface_names`: interface descriptions by device, e.g. vtnet0 → WAN. */
export const InterfaceNamesSchema = phpRecord(z.string()).catch({})
