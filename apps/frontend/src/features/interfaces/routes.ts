import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordRaw } from 'vue-router'
import { mockSectionNav } from '@/features/mock/routes'
import { interfacesPaths } from './paths'

type LazyComponent = () => Promise<RouteComponent>

/**
 * A list and its drawer: `<path>/create` adds a record, `<path>/edit/:id`
 * edits one. The list and the drawer routes share components, so opening the
 * drawer doesn't remount the list. Until the whole section is real, the mock
 * draws its navigation.
 */
function listRoutes(
  path: string,
  titleKey: ParseKeys,
  list: LazyComponent,
  detail: LazyComponent
): RouteRecordRaw[] {
  const nav = mockSectionNav('interfaces')
  const components = { section: nav.component, default: list }
  const props = { section: nav.props, default: false }
  const meta = { titleKey }
  return [
    { path, components, props, meta },
    {
      path: `${path}/create`,
      components: { ...components, detail },
      props: { ...props, detail: false },
      meta,
    },
    {
      path: `${path}/edit/:id`,
      components: { ...components, detail },
      props: { ...props, detail: true },
      meta,
    },
  ]
}

/** A tab of records that only shows them, e.g. a status. */
function viewRoute(path: string, titleKey: ParseKeys, view: LazyComponent): RouteRecordRaw {
  const nav = mockSectionNav('interfaces')
  return {
    path,
    components: { section: nav.component, default: view },
    props: { section: nav.props, default: false },
    meta: { titleKey },
  }
}

const vips = {
  addresses: () => import('./vips/views/AddressesView.vue'),
  detail: () => import('./vips/components/VipDetail.vue'),
  status: () => import('./vips/views/StatusView.vue'),
  pfsync: () => import('./vips/views/PfsyncView.vue'),
}

const hostwatch = {
  settings: () => import('./hostwatch/views/SettingsView.vue'),
  hosts: () => import('./hostwatch/views/HostsView.vue'),
}

const neighbors = {
  list: () => import('./neighbors/views/NeighborsView.vue'),
  detail: () => import('./neighbors/components/NeighborDetail.vue'),
}

const settings = {
  general: () => import('./settings/views/GeneralView.vue'),
  ipv6: () => import('./settings/views/Ipv6View.vue'),
}

const devices = {
  vlan: () => import('./devices/views/VlanView.vue'),
  vlanDetail: () => import('./devices/components/VlanDetail.vue'),
  lagg: () => import('./devices/views/LaggView.vue'),
  laggDetail: () => import('./devices/components/LaggDetail.vue'),
  bridge: () => import('./devices/views/BridgeView.vue'),
  bridgeDetail: () => import('./devices/components/BridgeDetail.vue'),
  loopback: () => import('./devices/views/LoopbackView.vue'),
  loopbackDetail: () => import('./devices/components/LoopbackDetail.vue'),
  tap: () => import('./devices/views/TapView.vue'),
  tapDetail: () => import('./devices/components/TapDetail.vue'),
  gif: () => import('./devices/views/GifView.vue'),
  gifDetail: () => import('./devices/components/GifDetail.vue'),
  gre: () => import('./devices/views/GreView.vue'),
  greDetail: () => import('./devices/components/GreDetail.vue'),
  vxlan: () => import('./devices/views/VxlanView.vue'),
  vxlanDetail: () => import('./devices/components/VxlanDetail.vue'),
}

export const interfacesRoutes: RouteRecordRaw[] = [
  ...listRoutes(
    interfacesPaths.interfaces,
    'interfaces.overview.document_title',
    () => import('./views/OverviewView.vue'),
    () => import('./components/AssignmentDetail.vue')
  ),
  { path: interfacesPaths.virtualDevices, redirect: interfacesPaths.vlan },
  ...listRoutes(
    interfacesPaths.vlan,
    'interfaces.devices.vlan.document_title',
    devices.vlan,
    devices.vlanDetail
  ),
  ...listRoutes(
    interfacesPaths.lagg,
    'interfaces.devices.lagg.document_title',
    devices.lagg,
    devices.laggDetail
  ),
  ...listRoutes(
    interfacesPaths.bridge,
    'interfaces.devices.bridge.document_title',
    devices.bridge,
    devices.bridgeDetail
  ),
  ...listRoutes(
    interfacesPaths.loopback,
    'interfaces.devices.loopback.document_title',
    devices.loopback,
    devices.loopbackDetail
  ),
  ...listRoutes(
    interfacesPaths.tap,
    'interfaces.devices.tap.document_title',
    devices.tap,
    devices.tapDetail
  ),
  { path: interfacesPaths.tunnels, redirect: interfacesPaths.gif },
  ...listRoutes(
    interfacesPaths.gif,
    'interfaces.tunnels.gif.document_title',
    devices.gif,
    devices.gifDetail
  ),
  ...listRoutes(
    interfacesPaths.gre,
    'interfaces.tunnels.gre.document_title',
    devices.gre,
    devices.greDetail
  ),
  ...listRoutes(
    interfacesPaths.vxlan,
    'interfaces.tunnels.vxlan.document_title',
    devices.vxlan,
    devices.vxlanDetail
  ),
  { path: interfacesPaths.vips, redirect: interfacesPaths.vipAddresses },
  ...listRoutes(
    interfacesPaths.vipAddresses,
    'interfaces.vips.addresses.document_title',
    vips.addresses,
    vips.detail
  ),
  viewRoute(interfacesPaths.vipStatus, 'interfaces.vips.status.document_title', vips.status),
  viewRoute(interfacesPaths.vipPfsync, 'interfaces.vips.pfsync.document_title', vips.pfsync),
  { path: interfacesPaths.hostwatch, redirect: interfacesPaths.hostwatchHosts },
  viewRoute(
    interfacesPaths.hostwatchSettings,
    'interfaces.hostwatch.settings.document_title',
    hostwatch.settings
  ),
  viewRoute(
    interfacesPaths.hostwatchHosts,
    'interfaces.hostwatch.hosts.document_title',
    hostwatch.hosts
  ),
  ...listRoutes(
    interfacesPaths.neighbors,
    'interfaces.neighbors.document_title',
    neighbors.list,
    neighbors.detail
  ),
  { path: interfacesPaths.settings, redirect: interfacesPaths.settingsGeneral },
  viewRoute(
    interfacesPaths.settingsGeneral,
    'interfaces.settings.general.document_title',
    settings.general
  ),
  viewRoute(interfacesPaths.settingsIpv6, 'interfaces.settings.ipv6.document_title', settings.ipv6),
]
