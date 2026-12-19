/** URLs of the VPN pages: /vpn/<page>/<tab>[/create | /edit/<id>]. */
export const vpnPaths = {
  status: '/vpn/status',
  statusWireguard: '/vpn/status/wireguard',
  statusOpenvpn: '/vpn/status/openvpn',
  statusOpenvpnRoutes: '/vpn/status/openvpn-routes',
  statusIpsec: '/vpn/status/ipsec',
  statusIpsecLeases: '/vpn/status/ipsec-leases',
  wireguard: '/vpn/wireguard',
  wireguardInstances: '/vpn/wireguard/instances',
  /** Peers listed under their instance open over that list. */
  wireguardInstancePeers: '/vpn/wireguard/instances/peers',
  wireguardPeers: '/vpn/wireguard/peers',
  wireguardLogs: '/vpn/wireguard/logs',
  openvpn: '/vpn/openvpn',
  openvpnInstances: '/vpn/openvpn/instances',
  openvpnOverrides: '/vpn/openvpn/overrides',
  openvpnStaticKeys: '/vpn/openvpn/static-keys',
  /** Still a mock-up (features/mock/vpn.ts). */
  openvpnExport: '/vpn/openvpn/export',
  openvpnLogs: '/vpn/openvpn/logs',
  ipsec: '/vpn/ipsec',
  ipsecConnections: '/vpn/ipsec/connections',
  ipsecPools: '/vpn/ipsec/pools',
  ipsecPsks: '/vpn/ipsec/pre-shared-keys',
  ipsecKeyPairs: '/vpn/ipsec/key-pairs',
  ipsecVtis: '/vpn/ipsec/vti',
  ipsecManualSpds: '/vpn/ipsec/manual-spd',
  ipsecSettings: '/vpn/ipsec/settings',
  ipsecLogs: '/vpn/ipsec/logs',
  ipsecDatabases: '/vpn/ipsec-databases',
  ipsecSad: '/vpn/ipsec-databases/sad',
  ipsecSpd: '/vpn/ipsec-databases/spd',
} as const

/** The drawer of a new record of a list. */
export const createPath = (list: string) => `${list}/create`
/** The drawer of a record of a list. */
export const editPath = (list: string, id: string) => `${list}/edit/${id}`

/** The parts of an IPsec connection, each opened over the connection's drawer. */
export type ConnectionPart = 'local' | 'remote' | 'child'

/** The drawer of a part of an IPsec connection; a new one without `id`. */
export const connectionPartPath = (connection: string, part: ConnectionPart, id?: string) =>
  `${editPath(vpnPaths.ipsecConnections, connection)}/${part}/${id ? `edit/${id}` : 'create'}`
