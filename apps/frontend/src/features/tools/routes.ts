import type { RouteComponent, RouteRecordRaw } from 'vue-router'

/** The tools, for the routes of the features that host them. */
export const toolViews = {
  ping: () => import('./views/PingView.vue'),
  traceRoute: () => import('./views/TraceRouteView.vue'),
  portProbe: () => import('./views/PortProbeView.vue'),
  dnsLookup: () => import('./views/DnsLookupView.vue'),
}

/**
 * Ping and trace-route records for a host section. `base` is the path prefix
 * (without a leading slash) and `section` the section navigation component,
 * which the host feature owns.
 */
export function toolRoutes(
  base: string,
  section: RouteComponent | (() => Promise<RouteComponent>)
): RouteRecordRaw[] {
  return [
    {
      path: `${base}/trace-route`,
      name: 'RoutingTraceRoute',
      components: { section, default: toolViews.traceRoute },
    },
    {
      path: `${base}/ping`,
      name: 'RoutingPing',
      components: { section, default: toolViews.ping },
    },
  ]
}
