import type { ParseKeys } from 'i18next'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { vpnPaths } from './paths'
import { ipsecSource, openvpnSource, wireguardSource } from './sources'

interface VpnPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey: ParseKeys
  /** What a page applies: see `Source`. A page without any applies on save. */
  sources?: readonly Source[]
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The VPN pages and their tabs. */
export const vpnPages = {
  status: {
    titleKey: 'vpn.status.title',
    viewsKey: 'vpn.status.views',
    tabs: [
      { labelKey: 'vpn.status.tabs.wireguard', to: vpnPaths.statusWireguard },
      { labelKey: 'vpn.status.tabs.openvpn', to: vpnPaths.statusOpenvpn },
      { labelKey: 'vpn.status.tabs.openvpn_routes', to: vpnPaths.statusOpenvpnRoutes },
      { labelKey: 'vpn.status.tabs.ipsec', to: vpnPaths.statusIpsec },
      { labelKey: 'vpn.status.tabs.ipsec_leases', to: vpnPaths.statusIpsecLeases },
    ],
  },
  wireguard: {
    titleKey: 'vpn.wireguard.title',
    sources: [wireguardSource],
    viewsKey: 'vpn.wireguard.views',
    tabs: [
      { labelKey: 'vpn.wireguard.tabs.instances', to: vpnPaths.wireguardInstances },
      { labelKey: 'vpn.wireguard.tabs.peers', to: vpnPaths.wireguardPeers },
      { labelKey: 'vpn.wireguard.tabs.logs', to: vpnPaths.wireguardLogs },
    ],
  },
  openvpn: {
    titleKey: 'vpn.openvpn.title',
    sources: [openvpnSource],
    viewsKey: 'vpn.openvpn.views',
    tabs: [
      { labelKey: 'vpn.openvpn.tabs.instances', to: vpnPaths.openvpnInstances },
      { labelKey: 'vpn.openvpn.tabs.overrides', to: vpnPaths.openvpnOverrides },
      { labelKey: 'vpn.openvpn.tabs.static_keys', to: vpnPaths.openvpnStaticKeys },
      { labelKey: 'vpn.openvpn.tabs.export', to: vpnPaths.openvpnExport },
      { labelKey: 'vpn.openvpn.tabs.logs', to: vpnPaths.openvpnLogs },
    ],
  },
  ipsec: {
    titleKey: 'vpn.ipsec.title',
    sources: [ipsecSource],
    viewsKey: 'vpn.ipsec.views',
    tabs: [
      { labelKey: 'vpn.ipsec.tabs.connections', to: vpnPaths.ipsecConnections },
      { labelKey: 'vpn.ipsec.tabs.pools', to: vpnPaths.ipsecPools },
      { labelKey: 'vpn.ipsec.tabs.psks', to: vpnPaths.ipsecPsks },
      { labelKey: 'vpn.ipsec.tabs.key_pairs', to: vpnPaths.ipsecKeyPairs },
      { labelKey: 'vpn.ipsec.tabs.vtis', to: vpnPaths.ipsecVtis },
      { labelKey: 'vpn.ipsec.tabs.manual_spds', to: vpnPaths.ipsecManualSpds },
      { labelKey: 'vpn.ipsec.tabs.settings', to: vpnPaths.ipsecSettings },
      { labelKey: 'vpn.ipsec.tabs.logs', to: vpnPaths.ipsecLogs },
    ],
  },
  ipsecDatabases: {
    titleKey: 'vpn.ipsec_databases.title',
    viewsKey: 'vpn.ipsec_databases.views',
    tabs: [
      { labelKey: 'vpn.ipsec_databases.tabs.sad', to: vpnPaths.ipsecSad },
      { labelKey: 'vpn.ipsec_databases.tabs.spd', to: vpnPaths.ipsecSpd },
    ],
  },
} as const satisfies Record<string, VpnPageDef>

export type VpnPageId = keyof typeof vpnPages
