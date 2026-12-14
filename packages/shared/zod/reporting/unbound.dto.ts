import { z } from 'zod'
import { phpRecord } from '../common.dto'

// OPNsense\Unbound\Api\OverviewController, and `general.stats` of its
// SettingsController.

export const UnboundStatsEnabledSchema = z.looseObject({ enabled: z.string() })

export const UnboundStatsSettingsSchema = z.looseObject({
  unbound: z.looseObject({ general: z.looseObject({ stats: z.string() }) }),
})

/** `rolling/<hours>`: by time in seconds, as "1797004260.0". */
export const QueryCountsSchema = phpRecord(
  z.looseObject({ total: z.number(), blocked: z.number() })
)

/** `rolling/<hours>/1`: the ten busiest clients at each time, by address. */
export const ClientCountsSchema = phpRecord(
  phpRecord(z.looseObject({ count: z.number(), hostname: z.string() }))
)

/** A percentage: "34.52", or 0. */
const percentage = z.coerce.number()
const share = z.looseObject({ total: z.number(), pcnt: percentage })

export const QueryTotalsSchema = z.union([
  z.looseObject({
    total: z.number(),
    blocklist_size: z.number(),
    resolved: share,
    blocked: share,
    /** In seconds. */
    start_time: z.number(),
    /** By domain, most frequent first. */
    top: phpRecord(share),
    top_blocked: phpRecord(share),
  }),
  // The firewall could not read its statistics.
  z.array(z.never()).transform(() => null),
])

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? '')

export const QuerySearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      /** The blocklist policy that matched. */
      uuid: text,
      time: z.number(),
      client: z.string(),
      family: text,
      type: text,
      domain: z.string(),
      /** "Pass", "Block" or "Drop". */
      action: text,
      source: text,
      rcode: text,
      resolve_time_ms: z.number().nullish(),
      dnssec_status: text,
      ttl: z.number().nullish(),
      blocklist: text,
      category: text,
      policy: text,
      /** 0: resolved, 1: answered by the firewall itself, 2: not found or failed, 3: blocked, 4: dropped. */
      status: z.number(),
    })
  ),
})

/** `get_policies`, by uuid. Lists are comma-separated. */
export const BlocklistPoliciesSchema = phpRecord(
  z.looseObject({
    enabled: z.string(),
    description: text,
    source_nets: text,
    allowlists: text,
    blocklists: text,
  })
)
