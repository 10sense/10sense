import { z } from 'zod'
import { CsvImportResultSchema } from '../common.dto'

// Unbound DNS (OPNsense\Unbound\Api\SettingsController, DiagnosticsController,
// ServiceController). The record `get_*` endpoints are read field by field
// with `readModel` (lib/modelForm), so only their wrapper is described here.

const text = z.string().catch('')

const Row = z.looseObject({ uuid: z.string(), enabled: text })

/** An alias of a host override, in its `_children`: empty names take the override's. */
const HostAliasRow = Row.extend({ hostname: text, domain: text, description: text })
export type HostAliasRow = z.infer<typeof HostAliasRow>

/** search_host_override, with each override's aliases in `_children` (from 26.7). */
export const HostOverrideSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      hostname: text,
      domain: text,
      rr: text,
      mxprio: text,
      mx: text,
      server: text,
      txtdata: text,
      ttl: text,
      description: text,
      _children: z.array(HostAliasRow).catch([]).optional(),
    })
  ),
})
export type HostOverrideSearchRow = z.infer<typeof HostOverrideSearchSchema>['rows'][number]

/** upload_host_overrides: what was saved, and why the other rows were not. */
export const HostOverrideImportSchema = CsvImportResultSchema

/** search_forward and search_dot: the same model (`dots.dot`), by type. */
export const ServerSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      domain: text,
      server: text,
      port: text,
      verify: text,
      description: text,
    })
  ),
})
export type ServerSearchRow = z.infer<typeof ServerSearchSchema>['rows'][number]

/** search_dnsbl: `type` holds the keys, `%type` their names. */
export const BlocklistSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      type: text,
      '%type': text.optional(),
      source_nets: text,
      description: text,
    })
  ),
})
export type BlocklistSearchRow = z.infer<typeof BlocklistSearchSchema>['rows'][number]

/** search_acl: `%action` is the action's name. */
export const AclSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      name: text,
      action: text,
      '%action': text.optional(),
      networks: text,
      description: text,
    })
  ),
})
export type AclSearchRow = z.infer<typeof AclSearchSchema>['rows'][number]

/** settings/get. */
export const UnboundSettingsSchema = z.looseObject({
  unbound: z.record(z.string(), z.unknown()),
})

/** settings/get_nameservers: the addresses, or a message when configd failed. */
export const NameserversSchema = z.union([
  z.array(z.string()),
  z.looseObject({ message: z.string() }),
])

/** service/status. */
export const ServiceStatusSchema = z.looseObject({ status: z.string() })

const count = z.string().catch('')

/** One thread's counters of diagnostics/stats, or their total. */
export const ThreadStatsSchema = z.looseObject({
  num: z.looseObject({
    queries: count,
    queries_ip_ratelimited: count,
    cachehits: count,
    cachemiss: count,
    prefetch: count,
    expired: count,
    recursivereplies: count,
  }),
  requestlist: z.looseObject({
    avg: count,
    max: count,
    overwritten: count,
    exceeded: count,
    current: z.looseObject({ all: count, user: count }).catch({ all: '', user: '' }),
  }),
  recursion: z.looseObject({
    time: z.looseObject({ avg: count, median: count }).catch({ avg: '', median: '' }),
  }),
  tcpusage: count,
})
export type ThreadStats = z.infer<typeof ThreadStatsSchema>

/** diagnostics/stats: `thread<n>` per thread, `total`, and the times in seconds. */
export const StatsSchema = z.looseObject({
  status: z.string(),
  data: z
    .looseObject({
      total: ThreadStatsSchema,
      time: z.looseObject({ now: count, up: count, elapsed: count }),
    })
    .catchall(z.unknown()),
})

/** The policy fields of one tested domain, flat (newer firewalls) or under `policy` (older ones). */
const blocklistMatch = {
  bl: text,
  category: text,
  description: text,
  prio: z.union([z.string(), z.number()]).catch(''),
  source_nets: z.union([z.string(), z.array(z.string())]).catch(''),
  address: text,
  rcode: text,
}

/**
 * diagnostics/test_blocklist. Newer firewalls test several domains (comma
 * separated) and answer one row per domain. Older ones (before upstream
 * #11158, e.g. 26.1) test one domain and answer `{status, action, policy?}`.
 * Both answer `{status: "error"}` when the test script prints nothing.
 */
export const BlocklistTestSchema = z.union([
  z.array(z.looseObject({ domain: z.string(), status: text, action: text, ...blocklistMatch })),
  z.looseObject({
    status: z.string(),
    action: text,
    policy: z.looseObject(blocklistMatch).optional(),
  }),
])
