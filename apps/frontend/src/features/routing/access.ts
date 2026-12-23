import { logUrl, type AccessMap } from '@/features/app/access'
import { routingPaths } from './paths'

export const routingAccess: AccessMap = {
  [routingPaths.staticRoutes]: ['/api/routes/routes/searchroute'],
  [routingPaths.routingTable]: ['/api/diagnostics/interface/get_routes'],
  [routingPaths.routingLogs]: [logUrl('routing')],
  [routingPaths.gateways]: ['/api/routing/settings/search_gateway'],
  [routingPaths.gatewayLogs]: [logUrl('gateways')],
  [routingPaths.gatewayGroups]: ['/api/routing/group_settings/search'],
  [routingPaths.gatewayGroupLogs]: [logUrl('gateways')],
  [routingPaths.traceRoute]: ['/api/diagnostics/traceroute/get'],
  [routingPaths.ping]: ['/api/diagnostics/ping/get'],
}
