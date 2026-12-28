import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hasRecording } from './recording'
import { ROUTES } from './routes'

/** The pages with a pending changes button, by where their tabs are, and the sources they apply. */
const PAGES: Record<string, string[]> = {
  '/services/unbound': ['apply:unbound', 'apply:unbound-dnsbl'],
  '/services/kea-dhcpv4': ['apply:kea'],
  '/services/kea-dhcpv6': ['apply:kea'],
  '/services/kea-ddns': ['apply:kea'],
  '/services/captive-portal': ['apply:captive-portal'],
  '/services/dnsmasq': ['apply:dnsmasq'],
  '/services/intrusion-detection': ['apply:ids'],
  '/services/dhcp-relay': ['apply:dhcrelay'],
  '/services/router-advertisements': ['apply:radvd'],
  '/services/monit': ['apply:monit'],
  '/routing/routes': ['apply:routes'],
  '/routing/gateways': ['apply:gateways'],
  '/routing/gateway-groups': ['apply:gateways'],
  '/interfaces/interfaces': ['apply:interfaces'],
  '/interfaces/virtual-devices': [
    'apply:vlan',
    'apply:lagg',
    'apply:bridge',
    'apply:loopback',
    'apply:tap',
  ],
  '/interfaces/virtual-ips': ['apply:vip'],
  '/interfaces/tunnels': ['apply:gif', 'apply:gre', 'apply:vxlan'],
  '/interfaces/neighbors': ['apply:neighbor'],
  '/interfaces/wireless': ['apply:wireless'],
  '/settings/hardware': ['apply:tunables'],
  '/settings/logging': ['apply:syslog'],
  '/settings/scheduled-tasks': ['apply:jobs'],
  '/vpn/wireguard': ['apply:wireguard'],
  '/vpn/openvpn': ['apply:openvpn'],
  '/vpn/ipsec': ['apply:ipsec'],
  '/firewall/aliases': ['apply:aliases'],
  '/firewall/groups': ['apply:groups'],
  '/firewall/nat': ['apply:source_nat', 'apply:d_nat', 'apply:one_to_one', 'apply:npt'],
  '/firewall/rules': ['apply:filter'],
  '/firewall/shaper': ['apply:shaper'],
  '/firewall/diagnostics/sessions': ['apply:filter'],
}

/** A page's tabs, or the page itself, without the drawers. */
const tabsOf = (page: string) =>
  ROUTES.filter(
    (route) =>
      (route === page || route.startsWith(`${page}/`)) &&
      !route.endsWith('/create') &&
      hasRecording(route)
  )

export interface PendingPage {
  page: string
  sources: string[]
  tabs: string[]
}
export const PENDING_PAGES: PendingPage[] = Object.entries(PAGES).map(([page, sources]) => ({
  page,
  sources,
  tabs: tabsOf(page),
}))

/** The sources that the app's own page definitions declare. */
export const declaredSources = (): string[] => {
  const features = join(import.meta.dirname, '../../frontend/src/features')
  const ids = globSync('*/pages.ts', { cwd: features }).flatMap((file) =>
    [...readFileSync(join(features, file), 'utf8').matchAll(/id: '(apply:[\w-]+)'/g)].map(
      ([, id]) => id!
    )
  )
  return [...new Set(ids)].sort()
}
