import {
  bool,
  defineModel,
  list,
  option,
  options,
  text,
  type ModelValuesOf,
} from '@/lib/model/schema'

// Kea DHCPv4's records as the model stores them (models/OPNsense/Kea/KeaDhcpv4.xml).
// `optional` fields came after 26.7.7: a subnet's interface and match
// condition, and the BOOTP server hostname and filename of subnets and
// reservations. Each record's fields are in the order of its dialog
// (controllers/OPNsense/Kea/forms/dialog*4.xml), but for its name, which
// comes first.

/** A subnet. */
export const subnetModel = defineModel({
  description: text(),
  subnet_id: text(),
  subnet: text(),
  allocator: option(),
  pools: text(),
  valid_lifetime: text(),
  'match-client-id': bool(),
  ping_check: bool(),
  interface: option({ optional: true }),
  match_code: option({ optional: true }),
  match_encoding: option({ optional: true }),
  match_data: text({ optional: true }),
  option_data_autocollect: bool(),
  'option_data.routers': list(),
  'option_data.domain_name_servers': list(),
  'option_data.domain_name': text(),
  'option_data.ntp_servers': list(),
  'option_data.static_routes': text(),
  'option_data.classless_static_route': text(),
  'option_data.domain_search': list(),
  'option_data.time_servers': list(),
  'option_data.tftp_server_name': text(),
  'option_data.boot_file_name': text(),
  'option_data.v6_only_preferred': text(),
  'option_data.v4_dnr': text(),
  option: options(),
  next_server: text(),
  server_hostname: text({ optional: true }),
  boot_file_name: text({ optional: true }),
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

/** A reservation. */
export const reservationModel = defineModel({
  hostname: text(),
  description: text(),
  subnet: option(),
  ip_address: text(),
  hw_address: text(),
  client_id: text(),
  'option_data.routers': list(),
  'option_data.static_routes': text(),
  'option_data.classless_static_route': text(),
  'option_data.domain_name_servers': list(),
  'option_data.domain_name': text(),
  'option_data.domain_search': list(),
  'option_data.ntp_servers': list(),
  'option_data.time_servers': list(),
  'option_data.tftp_server_name': text(),
  'option_data.boot_file_name': text(),
  option: options(),
  next_server: text(),
  server_hostname: text({ optional: true }),
  boot_file_name: text({ optional: true }),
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
