import type { FieldGroup } from '../fieldGroups'

// The fields of the Dnsmasq settings form, in the order of upstream's form XML
// (controllers/OPNsense/Dnsmasq/forms/general.xml). Keys are the model's
// (models/OPNsense/Dnsmasq/Dnsmasq.xml); labels and help texts are upstream's,
// in the catalog under `services.dnsmasq.settings.fields.<key>`. The records'
// fields are in `models.ts`.

/** general.xml, a card per header. */
export const settingsGroups: readonly FieldGroup[] = [
  {
    id: 'general',
    fields: [
      { key: 'enable', kind: 'check' },
      { key: 'interface', kind: 'interfaces' },
      { key: 'strictbind', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'dns',
    fields: [
      { key: 'port', kind: 'number' },
      { key: 'dnssec', kind: 'check' },
      { key: 'no_hosts', kind: 'check' },
      { key: 'expand_hosts', kind: 'check' },
      { key: 'log_queries', kind: 'check', advanced: true },
      { key: 'dns_forward_max', kind: 'number', advanced: true },
      { key: 'cache_size', kind: 'number', advanced: true },
      { key: 'local_ttl', kind: 'number', advanced: true },
      { key: 'no_ident', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'dns_query_forwarding',
    fields: [
      { key: 'strict_order', kind: 'check' },
      { key: 'domain_needed', kind: 'check' },
      { key: 'no_resolv', kind: 'check' },
      { key: 'no_private_reverse', kind: 'check' },
      { key: 'add_mac', kind: 'select', advanced: true },
      { key: 'add_subnet', kind: 'check', advanced: true },
      { key: 'strip_subnet', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'dhcp',
    fields: [
      { key: 'dhcp.no_interface', kind: 'interfaces', advanced: true },
      { key: 'dhcp.fqdn', kind: 'check' },
      { key: 'dhcp.domain', kind: 'text' },
      { key: 'dhcp.local', kind: 'check' },
      { key: 'dhcp.lease_max', kind: 'number', advanced: true },
      { key: 'dhcp.authoritative', kind: 'check' },
      { key: 'dhcp.reply_delay', kind: 'number' },
      { key: 'dhcp.default_fw_rules', kind: 'check' },
      { key: 'dhcp.enable_ra', kind: 'check' },
      { key: 'dhcp.host_ping', kind: 'check', advanced: true },
      { key: 'dhcp.nosync', kind: 'check' },
      { key: 'dhcp.log_dhcp', kind: 'check', advanced: true },
      { key: 'dhcp.log_quiet', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'isc_kea_dhcp_legacy',
    fields: [
      { key: 'regdhcp', kind: 'check' },
      { key: 'regdhcpdomain', kind: 'text' },
      { key: 'regdhcpstatic', kind: 'check' },
      { key: 'dhcpfirst', kind: 'check' },
    ],
  },
]

export const groupFields = (groups: readonly FieldGroup[]) => groups.flatMap((g) => g.fields)
