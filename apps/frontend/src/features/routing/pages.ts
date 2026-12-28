import type { ParseKeys } from 'i18next'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { routingPaths } from './paths'
import { gatewaysSource, routesSource } from './sources'

interface RoutingPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar; a page without tabs has none. */
  viewsKey?: ParseKeys
  /** What a page applies: see `Source`. A page without any applies on save. */
  sources?: readonly Source[]
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The Routing pages and their tabs. */
export const routingPages = {
  routes: {
    titleKey: 'routing.routes.title',
    sources: [routesSource],
    viewsKey: 'routing.views.label',
    tabs: [
      { labelKey: 'routing.views.tabs.static', to: routingPaths.staticRoutes },
      { labelKey: 'routing.views.tabs.table', to: routingPaths.routingTable },
      { labelKey: 'routing.views.tabs.logs', to: routingPaths.routingLogs },
    ],
  },
  gateways: {
    titleKey: 'routing.gateways.title',
    sources: [gatewaysSource],
    viewsKey: 'routing.gateways.views.label',
    tabs: [
      { labelKey: 'routing.gateways.views.tabs.list', to: routingPaths.gateways },
      { labelKey: 'routing.gateways.views.tabs.logs', to: routingPaths.gatewayLogs },
    ],
  },
  gatewayGroups: {
    titleKey: 'routing.gateway_groups.title',
    sources: [gatewaysSource],
    viewsKey: 'routing.gateway_groups.views.label',
    tabs: [
      { labelKey: 'routing.gateway_groups.views.tabs.list', to: routingPaths.gatewayGroups },
      { labelKey: 'routing.gateway_groups.views.tabs.logs', to: routingPaths.gatewayGroupLogs },
    ],
  },
} as const satisfies Record<string, RoutingPageDef>

export type RoutingPageId = keyof typeof routingPages
