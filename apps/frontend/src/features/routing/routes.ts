import type { RouteRecordRaw } from 'vue-router'
import { framePerPage } from '@/features/app/composables/pageFrame'
import { toolRoutes } from '@/features/tools/routes'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { RoutingPageId } from './pages'
import { routingPaths } from './paths'

const section = () => import('./components/RoutingSectionNav.vue')
const routesList = () => import('./views/RoutesListView.vue')
const routingTable = () => import('./views/RoutingTableView.vue')
const gatewaysList = () => import('./views/GatewaysListView.vue')
const routeDetail = () => import('./components/RouteDetail.vue')
const gatewayDetail = () => import('./components/GatewayDetail.vue')
const groupsList = () => import('./views/GatewayGroupsListView.vue')
const groupDetail = () => import('./components/GatewayGroupDetail.vue')
const routingLogs = () => import('./views/RoutingLogsView.vue')
const gatewayLogs = () => import('./views/GatewayLogsView.vue')
const groupLogs = () => import('./views/GatewayGroupLogsView.vue')

const frame = (page: RoutingPageId) =>
  framePerPage(() => import('./components/RoutingFrame.vue'), { page })

/**
 * A page of tabs: its frame (`RoutingFrame`, the title and tabs) is the route
 * and stays mounted from tab to tab; the tabs are its children, each naming
 * the shell's other regions (detail = the drawer, rendered by the frame). A
 * tab and its drawers share the tab's component, so opening the drawer
 * doesn't remount the list. A page either redirects to its first tab or shows
 * that tab as its empty child.
 */
function pageRoutes(
  path: string,
  page: RoutingPageId,
  children: RouteRecordRaw[],
  redirect?: string
): RouteRecordRaw {
  return {
    path,
    components: { section, default: frame(page) },
    meta: { page: pageKey('routing', page) },
    ...(redirect && { redirect }),
    children,
  }
}

export const routingRoutes: RouteRecordRaw[] = [
  { path: 'routing', redirect: routingPaths.staticRoutes },
  pageRoutes(
    routingPaths.routes,
    'routes',
    [
      { path: 'static', name: 'RoutingStaticRoutes', component: routesList },
      {
        path: 'static/create',
        name: 'RoutingStaticRouteCreate',
        components: { default: routesList, detail: routeDetail },
      },
      {
        path: 'static/edit/:id',
        name: 'RoutingStaticRouteEdit',
        components: { default: routesList, detail: routeDetail },
        props: { detail: true },
      },
      { path: 'table', name: 'RoutingTable', component: routingTable },
      { path: 'logs', name: 'RoutingLogs', component: routingLogs },
    ],
    routingPaths.staticRoutes
  ),
  pageRoutes(routingPaths.gateways, 'gateways', [
    { path: '', name: 'RoutingGateways', component: gatewaysList },
    { path: 'logs', name: 'RoutingGatewayLogs', component: gatewayLogs },
    {
      path: 'create',
      name: 'RoutingGatewayCreate',
      components: { default: gatewaysList, detail: gatewayDetail },
    },
    {
      path: 'edit/:id',
      name: 'RoutingGatewayEdit',
      components: { default: gatewaysList, detail: gatewayDetail },
      props: { detail: true },
    },
  ]),
  pageRoutes(routingPaths.gatewayGroups, 'gatewayGroups', [
    { path: '', name: 'RoutingGatewayGroups', component: groupsList },
    { path: 'logs', name: 'RoutingGatewayGroupLogs', component: groupLogs },
    {
      path: 'create',
      name: 'RoutingGatewayGroupCreate',
      components: { default: groupsList, detail: groupDetail },
    },
    {
      path: 'edit/:id',
      name: 'RoutingGatewayGroupEdit',
      components: { default: groupsList, detail: groupDetail },
      props: { detail: true },
    },
  ]),
  ...toolRoutes('routing', section),
]
