import {
  bool,
  defineModel,
  list,
  option,
  options,
  text,
  type ModelValuesOf,
} from '@/lib/model/schema'

// Dnsmasq's records as the model stores them (models/OPNsense/Dnsmasq/Dnsmasq.xml),
// each in the order of its dialog (controllers/OPNsense/Dnsmasq/forms/dialog*.xml)
// but for its name or description, which comes first.

/**
 * A host: a host override for DNS, and a DHCP reservation when it matches a
 * client by MAC address or client identifier.
 */
export const hostModel = defineModel({
  host: text(),
  domain: text(),
  local: bool(),
  ip: list(),
  aliases: list(),
  cnames: list(),
  client_id: text(),
  hwaddr: list(),
  lease_time: text(),
  set_tag: option(),
  ignore: bool(),
  descr: text(),
  comments: text(),
})

/** A domain override: the server that answers for a domain. */
export const domainModel = defineModel({
  domain: text(),
  descr: text(),
  sequence: text(),
  ip: text(),
  port: text(),
  srcip: text(),
  ipset: option(),
})

/** A DHCP range, of IPv4 or IPv6 addresses by its start address. */
export const rangeModel = defineModel({
  description: text(),
  interface: option(),
  set_tag: option(),
  start_addr: text(),
  end_addr: text(),
  subnet_mask: text(),
  constructor: option(),
  prefix_len: text(),
  ra_mode: options(),
  ra_priority: option(),
  ra_mtu: text(),
  ra_interval: text(),
  ra_router_lifetime: text(),
  mode: options(),
  lease_time: text(),
  domain_type: option(),
  domain: text(),
  nosync: bool(),
})
export type RangeForm = ModelValuesOf<typeof rangeModel>

/** A DHCP option, sent to clients ("set") or matched to tag them ("match"). */
export const optionModel = defineModel({
  description: text(),
  interface: option(),
  type: option(),
  option: option(),
  option6: option(),
  tag: options(),
  set_tag: option(),
  value: text(),
  force: bool(),
})
export type OptionForm = ModelValuesOf<typeof optionModel>

/** A DHCP boot option. */
export const bootModel = defineModel({
  description: text(),
  interface: option(),
  tag: options(),
  filename: text(),
  servername: text(),
  address: text(),
})

/** A DHCP tag. */
export const tagModel = defineModel({
  tag: text(),
})
