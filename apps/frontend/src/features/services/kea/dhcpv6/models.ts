import {
  bool,
  defineModel,
  list,
  option,
  options,
  text,
  type ModelValuesOf,
} from '@/lib/model/schema'

// Kea DHCPv6's records as the model stores them (models/OPNsense/Kea/KeaDhcpv6.xml),
// each in the order of its dialog (controllers/OPNsense/Kea/forms/dialog*6.xml)
// but for its name and description, which come first.

/** A subnet; with a dynamic prefix, the interface supplies its prefix and pools. */
export const subnetModel = defineModel({
  description: text(),
  subnet_id: text(),
  interface: option(),
  dynamic_prefix: bool(),
  subnet: text(),
  allocator: option(),
  'pd-allocator': option(),
  pools: text(),
  valid_lifetime: text(),
  option_data_autocollect: bool(),
  'option_data.dns_servers': list(),
  'option_data.domain_search': list(),
  'option_data.v6_dnr': text(),
  option: options(),
  ddns_forward_zone: text(),
  ddns_reverse_zone: text(),
  ddns_qualifying_suffix: text(),
  ddns_dns_server: text(),
  ddns_dns_port: text(),
  ddns_domain_key_name: text(),
  ddns_domain_key_secret: text(),
  ddns_domain_key_algorithm: option(),
  ddns_override_no_update: bool(),
  ddns_override_client_update: bool(),
  ddns_update_on_renew: bool(),
  ddns_conflict_resolution_mode: option(),
})
export type SubnetForm = ModelValuesOf<typeof subnetModel>

/** A prefix delegation pool; in a subnet of a dynamic prefix it has no prefix of its own. */
export const pdPoolModel = defineModel({
  prefix: text(),
  description: text(),
  subnet: option(),
  prefix_len: text(),
  delegated_len: text(),
})
export type PdPoolForm = ModelValuesOf<typeof pdPoolModel>

/**
 * A reservation. In a subnet of a dynamic prefix it has a suffix, which the
 * firewall adds to the current prefix, in place of an address and prefix
 * (OPNsense 26.7.12 and later).
 */
export const reservationModel = defineModel({
  hostname: text(),
  description: text(),
  subnet: option(),
  ip_address: text(),
  ip_address_suffix: text({ optional: true }),
  prefix: text(),
  duid: text(),
  hw_address: text(),
  domain_search: list(),
  option: options(),
})
export type ReservationForm = ModelValuesOf<typeof reservationModel>

/** A custom DHCP option, and the option a client must send for it. */
export const optionModel = defineModel({
  description: text(),
  match_code: option(),
  match_encoding: option(),
  match_data: text(),
  code: option(),
  encoding: option(),
  data: text(),
  force: bool(),
})

/** A server of a high-availability pair. */
export const peerModel = defineModel({
  name: text(),
  role: option(),
  url: text(),
})
