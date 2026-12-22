import { severities } from '@/features/app/components/log/severities'
import { firewallPaths } from '@/features/firewall/paths'
import { interfacesPaths } from '@/features/interfaces/paths'
import { routingPaths } from '@/features/routing/paths'
import { servicesPaths } from '@/features/services/paths'
import { vpnPaths } from '@/features/vpn/paths'

/**
 * The core logs the Live Log widget can follow, by their scope
 * (`/diagnostics/log/core/<scope>`), with the 10sense page that shows each.
 * Upstream lists the log pages of its menu; 10sense has no such menu, so the
 * list is fixed. A log the key may not read says so when its stream is
 * refused.
 */
export const logSources = [
  { scope: 'system' },
  { scope: 'audit' },
  { scope: 'configd' },
  { scope: 'lighttpd' },
  { scope: 'firewall', to: firewallPaths.logFilesGeneral },
  { scope: 'filter', to: firewallPaths.logFilesPlain },
  { scope: 'gateways', to: routingPaths.gatewayLogs },
  { scope: 'routing', to: routingPaths.routingLogs },
  { scope: 'hostwatch', to: interfacesPaths.hostwatchLogs },
  { scope: 'resolver', to: servicesPaths.unboundLogs },
  { scope: 'dnsmasq', to: servicesPaths.dnsmasqLogs },
  { scope: 'kea', to: servicesPaths.keaDhcpv4Logs },
  { scope: 'dhcrelay', to: servicesPaths.dhcpRelayLogs },
  { scope: 'portalauth', to: servicesPaths.captivePortalLogs },
  { scope: 'suricata', to: servicesPaths.idsLogs },
  { scope: 'monit', to: servicesPaths.monitLogs },
  { scope: 'ipsec', to: vpnPaths.ipsecLogs },
  { scope: 'openvpn', to: vpnPaths.openvpnLogs },
  { scope: 'wireguard', to: vpnPaths.wireguardLogs },
] as const satisfies readonly { scope: string; to?: string }[]

export type LogScope = (typeof logSources)[number]['scope']

/** Upstream's default: the system log. */
export const DEFAULT_LOG_SCOPE: LogScope = 'system'

/** The severities as severe as `threshold` or more, as the stream's `severity` filter. */
export const severityFilter = (threshold: string) =>
  severities.slice(0, (severities as readonly string[]).indexOf(threshold) + 1).join(',')
