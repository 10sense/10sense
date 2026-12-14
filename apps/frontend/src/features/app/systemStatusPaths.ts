import { isPathUnder } from './sections'
import { settingsPaths } from '@/features/settings/paths'

/**
 * Some status messages apply to one page only (`internalScope` in
 * library/OPNsense/System/Status), matched against the upstream page's path.
 * Our pages, most specific first, and the upstream page each one stands for.
 */
const UPSTREAM_PAGES: readonly [string, string][] = [
  ['/services/captive-portal', '/ui/captiveportal'],
  ['/services/dnsmasq', '/ui/dnsmasq'],
  ['/services/intrusion-detection/policies', '/ui/ids/policy'],
  ['/services/intrusion-detection', '/ui/ids'],
  ['/services/monit', '/ui/monit'],
  ['/services/unbound', '/ui/unbound/general'],
  ['/vpn/ipsec/connections', '/ui/ipsec/connections'],
  [settingsPaths.generalNetwork, '/system_general.php'],
  [settingsPaths.management, '/system_advanced_admin.php'],
  [settingsPaths.highAvailabilityConfiguration, '/ui/core/hasync'],
  [settingsPaths.updates, '/ui/core/firmware'],
]

export const upstreamPagePath = (path: string): string =>
  UPSTREAM_PAGES.find(([ours]) => isPathUnder(path, ours))?.[1] ?? path

/** The app's page for a message's upstream `location`, where there is one. */
const APP_PAGES: Record<string, string> = {
  '/crash_reporter.php': settingsPaths.crashReports,
  '/ui/unbound/dnsbl/index#blocklists': '/services/unbound/blocklists',
}

export const appPageFor = (location: string | null | undefined): string | undefined =>
  APP_PAGES[location ?? '']
