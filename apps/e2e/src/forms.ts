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
   * Options that the dev firewall has none of, by the end of the request that
   * lists them and their place in its answer: `get_queue`, `queue.pipe`.
   */
  offers?: { request: string; at: string }
  /** A page whose recording has what the app asks for only after the save. */
  after?: string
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
  '/interfaces/wireless/devices/create': { fields: { Adapter: FIRST } },
  '/services/captive-portal/vouchers/create': { fields: { 'Group name': 'group' } },
  '/services/dhcp-relay/relays/create': {
    fields: { Interface: FIRST, Destination: FIRST },
    offers: { request: 'get_relay', at: 'relay.destination' },
  },
  '/services/dnsmasq/dhcp-boot/create': { fields: { Filename: 'boot.efi' } },
  '/services/dnsmasq/dhcp-options/create': { fields: { 'DHCPv4 option': FIRST } },
  '/services/dnsmasq/dhcp-ranges/create': {
    fields: { 'Start address': '192.168.1.100', 'End address': '192.168.1.200' },
  },
  '/services/dnsmasq/dhcp-tags/create': { fields: { Tag: 'tag' } },
  '/services/dnsmasq/domains/create': { fields: { Domain: 'example.com' } },
  '/services/dnsmasq/hosts/create': {
    fields: { Host: 'host', 'IP addresses': { enter: '192.0.2.10' } },
  },
  '/services/intrusion-detection/adjustments/create': { fields: { SID: '2000001' } },
  '/services/intrusion-detection/policies/create': { fields: {} },
  '/services/intrusion-detection/user-defined/create': { fields: { Name: 'rule' } },
  '/services/kea-dhcpv4/ha-peers/create': {
    fields: { Name: 'peer', URL: 'http://192.0.2.10:8001/' },
  },
  '/services/kea-dhcpv4/reservations/create': {
    fields: { Subnet: FIRST, 'IP address': '192.168.1.50', 'MAC address': '00:00:5e:00:53:01' },
  },
  '/services/kea-dhcpv4/subnets/create': { fields: { Subnet: '192.0.2.0/24' } },
  '/services/kea-dhcpv6/ha-peers/create': {
    fields: { Name: 'peer', URL: 'http://192.0.2.10:8001/' },
  },
  '/services/kea-dhcpv6/options/create': {
    fields: { Name: 'option', 'Set code': FIRST, 'Set data': '01' },
  },
  '/services/kea-dhcpv6/pd-pools/create': { fields: { Subnet: FIRST, 'Prefix length': '56' } },
  '/services/kea-dhcpv6/reservations/create': {
    fields: {
      Subnet: FIRST,
      'IP address': '2001:db8::50',
      DUID: '00:03:00:01:00:00:5e:00:53:01',
    },
  },
  '/services/kea-dhcpv6/subnets/create': {
    fields: { Interface: FIRST, Subnet: '2001:db8:2::/64' },
  },
  '/services/monit/alerts/create': { fields: {} },
  '/services/monit/services/create': {
    // Either a PID file or a match: the first given hides the other.
    fields: { Name: 'service', 'PID File': '/var/run/fuzz.pid' },
  },
  '/services/monit/tests/create': { fields: { Name: 'test', Condition: 'cpu > 90%' } },
  '/services/network-time/servers/create': { fields: { Network: 'ntp.example.com' } },
  '/services/unbound/access-lists/create': {
    fields: { 'Access List Name': 'acl', Networks: { enter: '192.0.2.0/24' } },
  },
  '/services/unbound/blocklists/create': { fields: { Name: 'list' } },
  '/services/unbound/forwarding/create': { fields: { 'Server IP': '192.0.2.10' } },
  '/settings/backup/snapshots/create': { fields: {} },
  '/settings/certificates/certificates/create': { fields: { Description: 'cert' } },
  '/settings/users/groups/create': { fields: { 'Group name': 'grp' } },
  '/vpn/ipsec/key-pairs/create': { fields: { Name: 'pair', 'Public key': 'fuzz' } },
  '/vpn/ipsec/manual-spd/create': {
    fields: { 'Child SA': FIRST, 'Source network': '192.0.2.0/24' },
    offers: { request: 'manual_spd/get', at: 'spd.connection_child' },
  },
  '/vpn/ipsec/pools/create': { fields: { Name: 'pool', Network: '192.0.2.0/24' } },
  '/vpn/ipsec/pre-shared-keys/create': { fields: { 'Local identifier': 'local', Type: FIRST } },
  '/vpn/ipsec/vti/create': {
    fields: {
      Reqid: '100',
      'Tunnel local address': '192.0.2.1',
      'Tunnel remote address': '192.0.2.2',
    },
  },
  '/vpn/openvpn/overrides/create': { fields: { 'Common name': 'client' } },
  '/vpn/openvpn/static-keys/create': { fields: { Description: 'key', 'Static key': 'fuzz' } },
  '/vpn/wireguard/peers/create': {
    fields: {
      Name: 'peer',
      'Public key': 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      'Allowed IPs': { enter: '192.0.2.10/32' },
    },
    after: '/vpn/wireguard/instances',
  },
}
