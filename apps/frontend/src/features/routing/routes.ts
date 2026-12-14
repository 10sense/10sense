import type { RouteRecordRaw } from 'vue-router'
import { toolRoutes } from '@/features/tools/routes'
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

// Flat records: every route names all of its shell regions (section,
// default = L, detail = D) so AppShellLayout renders them side by side. The
// list and edit routes share components, so opening the drawer doesn't
// remount the list or the panel.
export const routingRoutes: RouteRecordRaw[] = [
  { path: 'routing', redirect: routingPaths.staticRoutes },
  { path: 'routing/routes', redirect: routingPaths.staticRoutes },
  {
    path: 'routing/routes/static',
    name: 'RoutingStaticRoutes',
    components: { section, default: routesList },
  },
  {
    path: 'routing/routes/static/create',
    name: 'RoutingStaticRouteCreate',
    components: { section, default: routesList, detail: routeDetail },
  },
  {
    path: 'routing/routes/static/edit/:id',
    name: 'RoutingStaticRouteEdit',
    components: { section, default: routesList, detail: routeDetail },
    props: { detail: true },
  },
  {
    path: 'routing/routes/table',
    name: 'RoutingTable',
    components: { section, default: routingTable },
  },
  {
    path: 'routing/routes/logs',
    name: 'RoutingLogs',
    components: { section, default: routingLogs },
  },
  {
    path: 'routing/gateways/logs',
    name: 'RoutingGatewayLogs',
    components: { section, default: gatewayLogs },
  },
  {
    path: 'routing/gateways',
    name: 'RoutingGateways',
    components: { section, default: gatewaysList },
  },
  {
    path: 'routing/gateways/create',
    name: 'RoutingGatewayCreate',
    components: { section, default: gatewaysList, detail: gatewayDetail },
  },
  {
    path: 'routing/gateways/edit/:id',
    name: 'RoutingGatewayEdit',
    components: { section, default: gatewaysList, detail: gatewayDetail },
    props: { detail: true },
  },
  {
    path: 'routing/gateway-groups/logs',
    name: 'RoutingGatewayGroupLogs',
    components: { section, default: groupLogs },
  },
  {
    path: 'routing/gateway-groups',
    name: 'RoutingGatewayGroups',
    components: { section, default: groupsList },
  },
  {
    path: 'routing/gateway-groups/create',
    name: 'RoutingGatewayGroupCreate',
    components: { section, default: groupsList, detail: groupDetail },
  },
  {
    path: 'routing/gateway-groups/edit/:id',
    name: 'RoutingGatewayGroupEdit',
    components: { section, default: groupsList, detail: groupDetail },
    props: { detail: true },
  },
  ...toolRoutes('routing', section),
]
