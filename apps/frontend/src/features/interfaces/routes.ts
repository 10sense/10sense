import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordMultipleViews, RouteRecordRaw } from 'vue-router'
import { framePerPage } from '@/features/app/composables/pageFrame'
import { mockSectionNav } from '@/features/mock/routes'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { TabbedPageId } from './pages'
import { netstatSections } from './netstat/netstat'
import { interfacesPaths, netstatPath } from './paths'

type LazyComponent = () => Promise<RouteComponent>
type Views = NonNullable<RouteRecordMultipleViews['components']>
type ViewProps = Exclude<RouteRecordMultipleViews['props'], boolean | undefined>

/**
 * The views of a tab's routes. Until the whole section is real, the mock
 * draws its navigation; under a page's route (`pageRoutes`), the page has it.
 */
function tabViews(view: LazyComponent, child: boolean): { components: Views; props: ViewProps } {
  const nav = mockSectionNav('interfaces')
  return child
    ? { components: { default: view }, props: { default: false } }
    : {
        components: { section: nav.component, default: view },
        props: { section: nav.props, default: false },
      }
}

/**
 * A page of tabs whose frame (`InterfacesFrame`) stays mounted from tab to
 * tab: the frame is the route, the tabs (at their own paths) its children.
 * `first` is where the page itself goes: the page itself, on a page of one
 * tab.
 */
function pageRoutes(
  path: string,
  page: TabbedPageId,
  first: string,
  children: RouteRecordRaw[]
): RouteRecordRaw {
  const nav = mockSectionNav('interfaces')
  return {
    path,
    components: {
      section: nav.component,
      default: framePerPage(() => import('./components/InterfacesFrame.vue'), { page }),
    },
    props: { section: nav.props, default: false },
    meta: { page: pageKey('interfaces', page) },
    ...(first !== path && { redirect: first }),
    children,
  }
}

const child = { child: true }

/**
 * A list and its drawer: `<path>/create` adds a record, `<path>/edit/:id`
 * edits one. The list and the drawer routes share components, so opening the
 * drawer doesn't remount the list.
 */
function listRoutes(
  path: string,
  titleKey: ParseKeys,
  list: LazyComponent,
  detail: LazyComponent,
  { child = false } = {}
): RouteRecordRaw[] {
  const { components, props } = tabViews(list, child)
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
function viewRoute(
  path: string,
  titleKey: ParseKeys,
  view: LazyComponent,
  { child = false } = {}
): RouteRecordRaw {
  return { path, ...tabViews(view, child), meta: { titleKey } }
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
  logs: () => import('./hostwatch/views/LogsView.vue'),
}

const neighbors = {
  list: () => import('./neighbors/views/NeighborsView.vue'),
  detail: () => import('./neighbors/components/NeighborDetail.vue'),
}

const packetCapture = {
  list: () => import('./packetCapture/views/PacketCaptureView.vue'),
  detail: () => import('./packetCapture/components/CaptureDetail.vue'),
}

const netstat = () => import('./netstat/views/NetstatView.vue')

const ppp = {
  list: () => import('./ppp/views/PppView.vue'),
  link: () => import('./ppp/components/LinkDetail.vue'),
  modem: () => import('./ppp/components/ModemDetail.vue'),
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
  wireless: () => import('./devices/views/WirelessView.vue'),
  wirelessDetail: () => import('./devices/components/WirelessDetail.vue'),
}

export const interfacesRoutes: RouteRecordRaw[] = [
  // No frame: the overview offers the page on screen itself.
  ...listRoutes(
    interfacesPaths.interfaces,
    'interfaces.overview.document_title',
    () => import('./overview/views/OverviewView.vue'),
    () => import('./overview/components/AssignmentDetail.vue')
  ).map((route) => ({
    ...route,
    meta: { ...route.meta, page: pageKey('interfaces', 'overview') },
  })),
  pageRoutes(interfacesPaths.virtualDevices, 'virtual', interfacesPaths.vlan, [
    ...listRoutes(
      interfacesPaths.vlan,
      'interfaces.devices.vlan.document_title',
      devices.vlan,
      devices.vlanDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.lagg,
      'interfaces.devices.lagg.document_title',
      devices.lagg,
      devices.laggDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.bridge,
      'interfaces.devices.bridge.document_title',
      devices.bridge,
      devices.bridgeDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.loopback,
      'interfaces.devices.loopback.document_title',
      devices.loopback,
      devices.loopbackDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.tap,
      'interfaces.devices.tap.document_title',
      devices.tap,
      devices.tapDetail,
      child
    ),
  ]),
  pageRoutes(interfacesPaths.tunnels, 'tunnels', interfacesPaths.gif, [
    ...listRoutes(
      interfacesPaths.gif,
      'interfaces.tunnels.gif.document_title',
      devices.gif,
      devices.gifDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.gre,
      'interfaces.tunnels.gre.document_title',
      devices.gre,
      devices.greDetail,
      child
    ),
    ...listRoutes(
      interfacesPaths.vxlan,
      'interfaces.tunnels.vxlan.document_title',
      devices.vxlan,
      devices.vxlanDetail,
      child
    ),
  ]),
  pageRoutes(interfacesPaths.vips, 'vips', interfacesPaths.vipAddresses, [
    ...listRoutes(
      interfacesPaths.vipAddresses,
      'interfaces.vips.addresses.document_title',
      vips.addresses,
      vips.detail,
      child
    ),
    viewRoute(
      interfacesPaths.vipStatus,
      'interfaces.vips.status.document_title',
      vips.status,
      child
    ),
    viewRoute(
      interfacesPaths.vipPfsync,
      'interfaces.vips.pfsync.document_title',
      vips.pfsync,
      child
    ),
  ]),
  pageRoutes(interfacesPaths.hostwatch, 'hostwatch', interfacesPaths.hostwatchHosts, [
    viewRoute(
      interfacesPaths.hostwatchSettings,
      'interfaces.hostwatch.settings.document_title',
      hostwatch.settings,
      child
    ),
    viewRoute(
      interfacesPaths.hostwatchHosts,
      'interfaces.hostwatch.hosts.document_title',
      hostwatch.hosts,
      child
    ),
    viewRoute(
      interfacesPaths.hostwatchLogs,
      'interfaces.hostwatch.logs.document_title',
      hostwatch.logs,
      child
    ),
  ]),
  // One view: the page is its only tab.
  pageRoutes(interfacesPaths.neighbors, 'neighbors', interfacesPaths.neighbors, [
    ...listRoutes(
      interfacesPaths.neighbors,
      'interfaces.neighbors.document_title',
      neighbors.list,
      neighbors.detail,
      child
    ),
  ]),
  // One view: the page is its only tab.
  pageRoutes(interfacesPaths.pointToPoint, 'ppp', interfacesPaths.pointToPoint, [
    ...listRoutes(
      interfacesPaths.pointToPoint,
      'interfaces.ppp.document_title',
      ppp.list,
      ppp.link,
      child
    ),
    // A modem's drawer, over the same list.
    ...listRoutes(
      interfacesPaths.pointToPointModem,
      'interfaces.ppp.document_title',
      ppp.list,
      ppp.modem,
      child
    ),
  ]),
  pageRoutes(interfacesPaths.wireless, 'wireless', interfacesPaths.wirelessDevices, [
    ...listRoutes(
      interfacesPaths.wirelessDevices,
      'interfaces.wireless.devices.document_title',
      devices.wireless,
      devices.wirelessDetail,
      child
    ),
    viewRoute(
      interfacesPaths.wirelessStatus,
      'interfaces.wireless.status.document_title',
      () => import('./wireless/views/StatusView.vue'),
      child
    ),
  ]),
  pageRoutes(interfacesPaths.packetCapture, 'packetCapture', interfacesPaths.packetCapture, [
    ...listRoutes(
      interfacesPaths.packetCapture,
      'interfaces.packet_capture.document_title',
      packetCapture.list,
      packetCapture.detail,
      child
    ),
  ]),
  // One view for the six tabs, each its section.
  pageRoutes(
    interfacesPaths.netstat,
    'netstat',
    netstatPath(netstatSections[0]),
    netstatSections.map((section) => ({
      path: netstatPath(section),
      component: netstat,
      props: { section },
      meta: { titleKey: `interfaces.netstat.document_titles.${section}` as const },
    }))
  ),
  pageRoutes(interfacesPaths.settings, 'settings', interfacesPaths.settingsGeneral, [
    viewRoute(
      interfacesPaths.settingsGeneral,
      'interfaces.settings.general.document_title',
      settings.general,
      child
    ),
    viewRoute(
      interfacesPaths.settingsIpv6,
      'interfaces.settings.ipv6.document_title',
      settings.ipv6,
      child
    ),
  ]),
]
