import { z } from 'zod'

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
