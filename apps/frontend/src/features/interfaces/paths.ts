/** URLs of the Interfaces section: /<tier 0>/<tier 1>[/<tab>][/<create|edit>/<id>]. */
export const interfacesPaths = {
  section: '/interfaces',
  interfaces: '/interfaces/interfaces',
  vips: '/interfaces/virtual-ips',
  vipAddresses: '/interfaces/virtual-ips/addresses',
  vipStatus: '/interfaces/virtual-ips/status',
  vipPfsync: '/interfaces/virtual-ips/pfsync',
  hostwatch: '/interfaces/hostwatch',
  hostwatchSettings: '/interfaces/hostwatch/settings',
  hostwatchHosts: '/interfaces/hostwatch/hosts',
  hostwatchLogs: '/interfaces/hostwatch/logs',
  neighbors: '/interfaces/neighbors',
  virtualDevices: '/interfaces/virtual-devices',
  vlan: '/interfaces/virtual-devices/vlan',
  lagg: '/interfaces/virtual-devices/lagg',
  bridge: '/interfaces/virtual-devices/bridge',
  loopback: '/interfaces/virtual-devices/loopback',
  tap: '/interfaces/virtual-devices/tap',
  tunnels: '/interfaces/tunnels',
  gif: '/interfaces/tunnels/gif',
  gre: '/interfaces/tunnels/gre',
  vxlan: '/interfaces/tunnels/vxlan',
  pointToPoint: '/interfaces/point-to-point',
  pointToPointModem: '/interfaces/point-to-point/modem',
  wireless: '/interfaces/wireless',
  wirelessDevices: '/interfaces/wireless/devices',
  wirelessStatus: '/interfaces/wireless/status',
  tests: '/interfaces/tests',
  ping: '/interfaces/tests/ping',
  traceRoute: '/interfaces/tests/trace-route',
  portProbe: '/interfaces/tests/port-probe',
  dnsLookup: '/interfaces/tests/dns-lookup',
  packetCapture: '/interfaces/packet-capture',
  netstat: '/interfaces/netstat',
  settings: '/interfaces/settings',
  settingsGeneral: '/interfaces/settings/general',
  settingsIpv6: '/interfaces/settings/ipv6',
} as const

/** A tab of Netstat: one section of netstat's (`NetstatSection`). */
export const netstatPath = (section: string) => `${interfacesPaths.netstat}/${section}`

export const editPath = (list: string, id: string) => `${list}/edit/${encodeURIComponent(id)}`

/** A new assignment of `device`. */
export const assignPath = (list: string, device: string) => ({
  path: `${list}/create`,
  query: { device },
})

export const createPath = (list: string) => `${list}/create`
