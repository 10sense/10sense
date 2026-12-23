import { logUrl, type AccessMap } from '@/features/app/access'
import { vpnPaths } from './paths'

export const vpnAccess: AccessMap = {
  [vpnPaths.statusWireguard]: ['/api/wireguard/service/show'],
  [vpnPaths.statusOpenvpn]: ['/api/openvpn/service/search_sessions'],
  [vpnPaths.statusOpenvpnRoutes]: ['/api/openvpn/service/search_routes'],
  [vpnPaths.statusIpsec]: ['/api/ipsec/sessions/search_phase1'],
  [vpnPaths.statusIpsecLeases]: ['/api/ipsec/leases/search'],
  [vpnPaths.wireguardInstances]: ['/api/wireguard/server/search_server'],
  [vpnPaths.wireguardPeers]: ['/api/wireguard/client/search_client'],
  [vpnPaths.wireguardLogs]: [logUrl('wireguard')],
  [vpnPaths.openvpnInstances]: ['/api/openvpn/instances/search'],
  [vpnPaths.openvpnOverrides]: ['/api/openvpn/client_overwrites/search'],
  [vpnPaths.openvpnStaticKeys]: ['/api/openvpn/instances/search_static_key'],
  [vpnPaths.openvpnExport]: ['/api/openvpn/export/providers'],
  [vpnPaths.openvpnLogs]: [logUrl('openvpn')],
  [vpnPaths.ipsecConnections]: ['/api/ipsec/connections/search_connection'],
  [vpnPaths.ipsecPools]: ['/api/ipsec/pools/search'],
  [vpnPaths.ipsecPsks]: ['/api/ipsec/pre_shared_keys/search_item'],
  [vpnPaths.ipsecKeyPairs]: ['/api/ipsec/key_pairs/search_item'],
  [vpnPaths.ipsecVtis]: ['/api/ipsec/vti/search'],
  [vpnPaths.ipsecManualSpds]: ['/api/ipsec/manual_spd/search'],
  [vpnPaths.ipsecSettings]: ['/api/ipsec/settings/get'],
  [vpnPaths.ipsecLogs]: [logUrl('ipsec')],
  [vpnPaths.ipsecSad]: ['/api/ipsec/sad/search'],
  [vpnPaths.ipsecSpd]: ['/api/ipsec/spd/search'],
}
