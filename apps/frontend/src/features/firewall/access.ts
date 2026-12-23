import { logUrl, type AccessMap } from '@/features/app/access'
import { firewallPaths } from './paths'

export const firewallAccess: AccessMap = {
  [firewallPaths.migration]: ['/api/firewall/migration/count_rules'],
  [firewallPaths.aliases]: ['/api/firewall/alias/search_item'],
  [firewallPaths.aliasesGeoip]: ['/api/firewall/alias/get_geo_ip'],
  // Nothing to read: the tab only runs updates.
  [firewallPaths.aliasesActions]: ['/api/firewall/alias/update/bogons'],
  [firewallPaths.categories]: ['/api/firewall/category/search_item'],
  [firewallPaths.groups]: ['/api/firewall/group/search_item'],
  [firewallPaths.natSourceNat]: ['/api/firewall/source_nat/search_rule'],
  [firewallPaths.natDNat]: ['/api/firewall/d_nat/search_rule'],
  [firewallPaths.natOneToOne]: ['/api/firewall/one_to_one/search_rule'],
  [firewallPaths.natNpt]: ['/api/firewall/npt/search_rule'],
  [firewallPaths.rules]: ['/api/firewall/filter/search_rule'],
  [firewallPaths.shaper]: ['/api/trafficshaper/settings/get'],
  [firewallPaths.shaperStatus]: ['/api/trafficshaper/service/statistics'],
  [firewallPaths.logFilesGeneral]: [logUrl('firewall')],
  [firewallPaths.logFilesLive]: ['/api/diagnostics/firewall/log'],
  [firewallPaths.logFilesOverview]: ['/api/diagnostics/firewall/stats'],
  [firewallPaths.logFilesPlain]: [logUrl('filter')],
  // Samples, without an API: the legacy pages.
  [firewallPaths.settingsSchedules]: ['/firewall_schedule.php'],
  [firewallPaths.settingsNormalization]: ['/firewall_scrub.php'],
  [firewallPaths.settingsAdvanced]: ['/system_advanced_firewall.php'],
  [firewallPaths.diagnosticsAliases]: ['/api/firewall/alias_util/aliases'],
  [firewallPaths.diagnosticsStates]: ['/api/diagnostics/firewall/query_states'],
  [firewallPaths.diagnosticsSessions]: ['/api/diagnostics/firewall/query_pf_top'],
  [firewallPaths.diagnosticsStatistics]: ['/api/diagnostics/firewall/pf_statistics/info'],
}
