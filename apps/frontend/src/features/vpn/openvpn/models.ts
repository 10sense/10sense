import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

// OpenVPN's records as the model stores them (models/OPNsense/OpenVPN/
// OpenVPN.xml), each in the order of its dialog
// (controllers/OPNsense/OpenVPN/forms/dialog*.xml). An instance's `vpnid`
// is not in its dialog: the firewall numbers it, and a save leaves it alone.

/** dialogInstance.xml: a server or a client. */
export const instanceModel = defineModel({
  // General settings
  role: option(),
  description: text(),
  enabled: bool(),
  proto: option(),
  port: text(),
  local: text(),
  'port-share': text(),
  dev_type: option(),
  verb: option(),
  maxclients: text(),
  keepalive_interval: text(),
  keepalive_timeout: text(),
  server: text(),
  server_ipv6: text(),
  nopool: bool(),
  bridge_gateway: text(),
  bridge_pool: text(),
  topology: option(),
  remote: list(),
  carp_depend_on: option(),
  // Trust
  cert: option(),
  remote_cert_tls: bool(),
  ca: option(),
  crl: option(),
  verify_client_cert: option(),
  use_ocsp: bool(),
  cert_depth: option(),
  tls_key: option(),
  auth: option(),
  'data-ciphers': options(),
  'data-ciphers-fallback': option(),
  // Authentication
  authmode: options(),
  local_group: option(),
  username_as_common_name: bool(),
  strictusercn: option(),
  username: text(),
  password: text(),
  'reneg-sec': text(),
  'auth-gen-token': text(),
  'auth-gen-token-renewal': text(),
  'auth-gen-token-secret': text(),
  provision_exclusive: bool(),
  // Routing
  push_route: list(),
  route: list(),
  push_excluded_routes: list(),
  // Miscellaneous
  various_flags: options(),
  various_push_flags: options(),
  push_inactive: text(),
  redirect_gateway: options(),
  route_metric: text(),
  register_dns: bool(),
  dns_domain: list(),
  dns_domain_search: list(),
  dns_servers: list(),
  ntp_servers: list(),
  tun_mtu: text(),
  fragment: text(),
  mssfix: bool(),
  compress_migrate: bool(),
  'ifconfig-pool-persist': bool(),
  'http-proxy': text(),
  'verify-x509-name': text(),
})

/** dialogCSO.xml: settings pushed to one client, by its common name. */
export const overrideModel = defineModel({
  // General settings
  enabled: bool(),
  servers: options(),
  description: text(),
  common_name: text(),
  block: bool(),
  push_reset: bool(),
  // Tunnel settings
  tunnel_network: text(),
  tunnel_networkv6: text(),
  local_networks: list(),
  remote_networks: list(),
  route_gateway: text(),
  redirect_gateway: options(),
  // Client settings
  register_dns: bool(),
  dns_domain: list(),
  dns_domain_search: list(),
  dns_servers: list(),
  ntp_servers: list(),
  wins_servers: list(),
})

/** dialogStaticKey.xml: a TLS key, for tls-auth or tls-crypt. */
export const staticKeyModel = defineModel({
  description: text(),
  mode: option(),
  key: text(),
})
