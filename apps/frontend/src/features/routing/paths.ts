/** URLs of the Routing section: /<tier 0>/<tier 1>/<tier 2>/<create|edit>/<id>. */
export const routingPaths = {
  routes: '/routing/routes',
  staticRoutes: '/routing/routes/static',
  routingTable: '/routing/routes/table',
  routingLogs: '/routing/routes/logs',
  gateways: '/routing/gateways',
  gatewayLogs: '/routing/gateways/logs',
  gatewayGroups: '/routing/gateway-groups',
  gatewayGroupLogs: '/routing/gateway-groups/logs',
  traceRoute: '/routing/trace-route',
  ping: '/routing/ping',
} as const
