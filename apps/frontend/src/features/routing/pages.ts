import type { ParseKeys } from 'i18next'
import { routingPaths } from './paths'

interface RoutingPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar; a page without tabs has none. */
  viewsKey?: ParseKeys
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The Routing pages and their tabs. */
export const routingPages = {
  routes: {
    titleKey: 'routing.routes.title',
    viewsKey: 'routing.views.label',
    tabs: [
      { labelKey: 'routing.views.tabs.static', to: routingPaths.staticRoutes },
      { labelKey: 'routing.views.tabs.table', to: routingPaths.routingTable },
      { labelKey: 'routing.views.tabs.logs', to: routingPaths.routingLogs },
    ],
  },
  gateways: {
    titleKey: 'routing.gateways.title',
    viewsKey: 'routing.gateways.views.label',
    tabs: [
      { labelKey: 'routing.gateways.views.tabs.list', to: routingPaths.gateways },
      { labelKey: 'routing.gateways.views.tabs.logs', to: routingPaths.gatewayLogs },
    ],
  },
  gatewayGroups: {
    titleKey: 'routing.gateway_groups.title',
    viewsKey: 'routing.gateway_groups.views.label',
    tabs: [
      { labelKey: 'routing.gateway_groups.views.tabs.list', to: routingPaths.gatewayGroups },
      { labelKey: 'routing.gateway_groups.views.tabs.logs', to: routingPaths.gatewayGroupLogs },
    ],
  },
} as const satisfies Record<string, RoutingPageDef>

export type RoutingPageId = keyof typeof routingPages
