import {
  bool,
  defineModel,
  list,
  option,
  options,
  text,
  type ModelValuesOf,
} from '@/lib/model/schema'

// Unbound's records as the model stores them (models/OPNsense/Unbound/Unbound.xml),
// each in the order of its dialog (controllers/OPNsense/Unbound/forms).

/** An access list. */
export const aclModel = defineModel({
  enabled: bool(),
  name: text(),
  description: text(),
  action: option(),
  networks: list(),
})
export type AclForm = ModelValuesOf<typeof aclModel>

/** A host override: which fields apply follows its record type (`rr`). */
export const hostModel = defineModel({
  enabled: bool(),
  description: text(),
  hostname: text(),
  domain: text(),
  rr: option(),
  mxprio: text(),
  mx: text(),
  server: text(),
  txtdata: text(),
  ttl: text(),
  addptr: bool(),
  aliases: list(),
})
export type HostForm = ModelValuesOf<typeof hostModel>

/** An alias of a host override. */
export const aliasModel = defineModel({
  enabled: bool(),
  description: text(),
  host: option(),
  hostname: text(),
  domain: text(),
})

/**
 * A server queries are forwarded to. Upstream keeps plain forwarders and DNS
 * over TLS servers in one list (`dots.dot`), told apart by `type`: here a
 * switch, on for DNS over TLS. The certificate hostname (`verify`) applies to
 * DNS over TLS only, "Forward TCP upstream" to plain forwarding only.
 */
export const serverModel = defineModel({
  enabled: bool(),
  description: text(),
  domain: text(),
  server: text(),
  type: bool({ option: { on: 'dot', off: 'forward' } }),
  verify: text(),
  port: text(),
  forward_first: bool(),
  forward_tcp_upstream: bool(),
})
export type ServerForm = ModelValuesOf<typeof serverModel>

/** A blocklist policy. */
export const blocklistModel = defineModel({
  enabled: bool(),
  description: text(),
  type: options(),
  lists: list(),
  allowlists: list(),
  blocklists: list(),
  wildcards: list(),
  source_nets: list(),
  cache_ttl: text(),
  address: text(),
  nxdomain: bool(),
})
