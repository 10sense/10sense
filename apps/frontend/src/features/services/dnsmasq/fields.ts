import type { ModelField } from '@/lib/model/wire'

// The fields of the Dnsmasq settings form, in the order of upstream's form XML
// (controllers/OPNsense/Dnsmasq/forms/general.xml). Keys are the model's
// (models/OPNsense/Dnsmasq/Dnsmasq.xml); labels and help texts are upstream's,
// in the catalog under `services.dnsmasq.settings.fields.<key>`. The records'
// fields are in `models.ts`.

/** general.xml. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'enable', kind: 'check' },
  { key: 'interface', kind: 'interfaces' },
  { key: 'strictbind', kind: 'check' },
  { key: 'port', kind: 'number' },
  { key: 'dnssec', kind: 'check' },
  { key: 'no_hosts', kind: 'check' },
  { key: 'expand_hosts', kind: 'check' },
  { key: 'log_queries', kind: 'check' },
  { key: 'dns_forward_max', kind: 'number' },
  { key: 'cache_size', kind: 'number' },
  { key: 'local_ttl', kind: 'number' },
  { key: 'no_ident', kind: 'check' },
  { key: 'strict_order', kind: 'check' },
  { key: 'domain_needed', kind: 'check' },
  { key: 'no_resolv', kind: 'check' },
  { key: 'no_private_reverse', kind: 'check' },
  { key: 'add_mac', kind: 'select' },
  { key: 'add_subnet', kind: 'check' },
  { key: 'strip_subnet', kind: 'check' },
  { key: 'dhcp.no_interface', kind: 'interfaces' },
  { key: 'dhcp.fqdn', kind: 'check' },
  { key: 'dhcp.domain', kind: 'text' },
  { key: 'dhcp.local', kind: 'check' },
  { key: 'dhcp.lease_max', kind: 'number' },
  { key: 'dhcp.authoritative', kind: 'check' },
  { key: 'dhcp.reply_delay', kind: 'number' },
  { key: 'dhcp.default_fw_rules', kind: 'check' },
  { key: 'dhcp.enable_ra', kind: 'check' },
  { key: 'dhcp.host_ping', kind: 'check' },
  { key: 'dhcp.nosync', kind: 'check' },
  { key: 'dhcp.log_dhcp', kind: 'check' },
  { key: 'dhcp.log_quiet', kind: 'check' },
  { key: 'regdhcp', kind: 'check' },
  { key: 'regdhcpdomain', kind: 'text' },
  { key: 'regdhcpstatic', kind: 'check' },
  { key: 'dhcpfirst', kind: 'check' },
]
