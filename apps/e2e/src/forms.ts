/**
 * How a field of a new record is filled in:
 * - a string is typed into it;
 * - `pick` chooses an option of a select, by its text or else the first that
 *   is not chosen yet;
 * - `enter` types a value that a list of choices does not offer;
 * - `tick` ticks a checkbox, which has the label of its option.
 */
export type Fill = string | { pick: true | string } | { enter: string } | { tick: true }

export interface NewRecord {
  /** What it needs before it can be saved, by the fields' labels. The edit then adds the marker. */
  fields: Record<string, Fill>
  /**
   * Options that the dev firewall has none of, by the last part of the request
   * that lists them and their place in its answer: `get_queue`, `queue.pipe`.
   */
  offers?: { request: string; at: string }
}

const FIRST: Fill = { pick: true }

/**
 * The new records whose type the dev firewall has none of, so that no edit
 * drawer stands for them. Their fields hold what the firewall asks for: the
 * replay takes any value, but the form's own checks do not.
 */
export const NEW_RECORDS: Record<string, NewRecord> = {
  '/firewall/categories/create': { fields: { Name: 'cat' } },
  '/firewall/groups/create': { fields: { Name: 'grp', Members: FIRST } },
  '/firewall/nat/destination-nat/create': { fields: {} },
  '/firewall/nat/npt/create': {
    fields: { 'Internal IPv6 prefix': 'fd00:1::/64', 'External IPv6 prefix': '2001:db8:1::/64' },
  },
  '/firewall/nat/one-to-one/create': {
    fields: { 'External network': '192.0.2.10', Source: { enter: '10.0.0.10' } },
  },
  '/firewall/nat/source-nat/create': { fields: { Interface: FIRST } },
  '/firewall/shaper/pipes/create': { fields: { Bandwidth: '10', Description: 'pipe' } },
  '/firewall/shaper/queues/create': {
    fields: { Pipe: FIRST, Description: 'queue' },
    offers: { request: 'get_queue', at: 'queue.pipe' },
  },
  '/firewall/shaper/rules/create': {
    fields: { Target: FIRST },
    offers: { request: 'get_rule', at: 'rule.target' },
  },
  '/interfaces/neighbors/create': {
    fields: { 'MAC address': '00:00:5e:00:53:01', 'IP address': '192.0.2.10' },
  },
  '/interfaces/tunnels/gif/create': {
    fields: { 'Local address': FIRST, 'Manual address': '192.0.2.10' },
  },
  '/interfaces/tunnels/gre/create': {
    fields: { 'Local address': FIRST, 'Manual address': '192.0.2.10' },
  },
  '/interfaces/virtual-devices/bridge/create': { fields: { 'Member interfaces': FIRST } },
  '/interfaces/virtual-devices/lagg/create': {
    // The members are checkboxes; this is the option offered below.
    fields: { fuzz: { tick: true } },
    offers: { request: 'get_item', at: 'lagg.members' },
  },
  '/interfaces/virtual-devices/loopback/create': { fields: { Description: 'lo' } },
  '/interfaces/virtual-devices/tap/create': { fields: { Description: 'tap' } },
  '/services/captive-portal/zones/create': { fields: { Name: 'zone' } },
  '/services/dhcp-relay/destinations/create': {
    fields: { Name: 'relay', Server: { enter: '192.0.2.10' } },
  },
  '/services/kea-dhcpv4/options/create': {
    fields: { Name: 'option', 'Set code': FIRST, 'Set data': '01' },
  },
  '/services/unbound/overrides/aliases/create': {
    fields: { 'Host override': FIRST, Host: 'host', Domain: 'example.com' },
  },
  '/services/unbound/overrides/create': {
    fields: { Domain: 'example.com', 'IP address': '192.0.2.10' },
  },
  '/settings/hardware/tunables/create': { fields: { Tunable: 'net.fuzz', Value: '1' } },
  '/settings/logging/remote/create': { fields: { Hostname: 'log.example.com' } },
  '/vpn/ipsec/connections/create': { fields: { Description: 'conn' } },
  '/vpn/openvpn/instances/create': {
    fields: {
      'Server (IPv4)': '10.8.0.0/24',
      'Server (IPv6)': 'fd00:8::/64',
      'Verify client certificate': { pick: 'none' },
    },
  },
}
