import type { AccessMap } from '@/features/app/access'
import { reportingPaths } from './paths'

export const reportingAccess: AccessMap = {
  [reportingPaths.traffic]: ['/api/diagnostics/traffic/interface'],
  [reportingPaths.health]: ['/api/diagnostics/systemhealth/get_rrd_list'],
  [reportingPaths.insight]: ['/api/diagnostics/networkinsight/get_metadata'],
  [reportingPaths.unbound]: ['/api/unbound/overview/is_enabled'],
  [reportingPaths.unboundSettings]: ['/api/unbound/settings/get'],
  [reportingPaths.netflow]: ['/api/diagnostics/netflow/getconfig'],
}
