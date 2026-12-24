import type { ParseKeys } from 'i18next'
import type { SourceDecl } from '@/features/app/reconfigure/registry'
import { netstatSections } from './netstat/netstat'
import { interfacesPaths, netstatPath } from './paths'

interface InterfacesPageDef {
  titleKey: ParseKeys
  viewsKey?: ParseKeys
  /** What a page applies: see `SourceDecl`. A page without any applies on save. */
  sources?: SourceDecl[]
  tabs: { labelKey: ParseKeys; to: string }[]
  /** Where a page without tabs is. */
  to?: string
}

/** The overview: the list of the interfaces, a page of its own without a frame. */
export const overviewPage = {
  titleKey: 'interfaces.overview.title',
  sources: [{ id: 'apply:interfaces' }],
  tabs: [],
  to: interfacesPaths.interfaces,
} satisfies InterfacesPageDef

/**
 * The Interfaces pages of tabs: a tab per device type, or per view of the same
 * records. A page of one view has no tabs, nor `viewsKey`.
 */
export const tabbedPages = {
  virtual: {
    titleKey: 'interfaces.devices.title',
    sources: [
      { id: 'apply:vlan', labelKey: 'interfaces.devices.tabs.vlan' },
      { id: 'apply:lagg', labelKey: 'interfaces.devices.tabs.lagg' },
      { id: 'apply:bridge', labelKey: 'interfaces.devices.tabs.bridge' },
      { id: 'apply:loopback', labelKey: 'interfaces.devices.tabs.loopback' },
      { id: 'apply:tap', labelKey: 'interfaces.devices.tabs.tap' },
    ],
    viewsKey: 'interfaces.devices.views',
    tabs: [
      { labelKey: 'interfaces.devices.tabs.vlan', to: interfacesPaths.vlan },
      { labelKey: 'interfaces.devices.tabs.lagg', to: interfacesPaths.lagg },
      { labelKey: 'interfaces.devices.tabs.bridge', to: interfacesPaths.bridge },
      { labelKey: 'interfaces.devices.tabs.loopback', to: interfacesPaths.loopback },
      { labelKey: 'interfaces.devices.tabs.tap', to: interfacesPaths.tap },
    ],
  },
  vips: {
    titleKey: 'interfaces.vips.title',
    sources: [{ id: 'apply:vip' }],
    viewsKey: 'interfaces.vips.views',
    tabs: [
      { labelKey: 'interfaces.vips.tabs.addresses', to: interfacesPaths.vipAddresses },
      { labelKey: 'interfaces.vips.tabs.status', to: interfacesPaths.vipStatus },
      { labelKey: 'interfaces.vips.tabs.pfsync', to: interfacesPaths.vipPfsync },
    ],
  },
  tunnels: {
    titleKey: 'interfaces.tunnels.title',
    sources: [
      { id: 'apply:gif', labelKey: 'interfaces.tunnels.tabs.gif' },
      { id: 'apply:gre', labelKey: 'interfaces.tunnels.tabs.gre' },
      { id: 'apply:vxlan', labelKey: 'interfaces.tunnels.tabs.vxlan' },
    ],
    viewsKey: 'interfaces.tunnels.views',
    tabs: [
      { labelKey: 'interfaces.tunnels.tabs.gif', to: interfacesPaths.gif },
      { labelKey: 'interfaces.tunnels.tabs.gre', to: interfacesPaths.gre },
      { labelKey: 'interfaces.tunnels.tabs.vxlan', to: interfacesPaths.vxlan },
    ],
  },
  hostwatch: {
    titleKey: 'interfaces.hostwatch.title',
    viewsKey: 'interfaces.hostwatch.views',
    tabs: [
      { labelKey: 'interfaces.hostwatch.tabs.hosts', to: interfacesPaths.hostwatchHosts },
      { labelKey: 'interfaces.hostwatch.tabs.settings', to: interfacesPaths.hostwatchSettings },
      { labelKey: 'interfaces.hostwatch.tabs.logs', to: interfacesPaths.hostwatchLogs },
    ],
  },
  neighbors: {
    titleKey: 'interfaces.neighbors.title',
    sources: [{ id: 'apply:neighbor' }],
    tabs: [],
    to: interfacesPaths.neighbors,
  },
  // The legacy interfaces_ppps.php: saving takes effect at once, so nothing to apply.
  ppp: {
    titleKey: 'interfaces.ppp.title',
    tabs: [],
    to: interfacesPaths.pointToPoint,
  },
  // The legacy status_wireless.php, and the devices.
  wireless: {
    titleKey: 'interfaces.wireless.title',
    sources: [{ id: 'apply:wireless' }],
    viewsKey: 'interfaces.wireless.views',
    tabs: [
      { labelKey: 'interfaces.wireless.tabs.status', to: interfacesPaths.wirelessStatus },
      { labelKey: 'interfaces.wireless.tabs.devices', to: interfacesPaths.wirelessDevices },
    ],
  },
  // Ping, trace route, port probe and DNS lookup: the tools of features/tools.
  tests: {
    titleKey: 'interfaces.tests.title',
    viewsKey: 'interfaces.tests.views',
    tabs: [
      { labelKey: 'interfaces.tests.tabs.ping', to: interfacesPaths.ping },
      { labelKey: 'interfaces.tests.tabs.trace_route', to: interfacesPaths.traceRoute },
      { labelKey: 'interfaces.tests.tabs.port_probe', to: interfacesPaths.portProbe },
      { labelKey: 'interfaces.tests.tabs.dns_lookup', to: interfacesPaths.dnsLookup },
    ],
  },
  // Upstream's Diagnostics › Packet capture: the jobs, a new one in the drawer.
  packetCapture: {
    titleKey: 'interfaces.packet_capture.title',
    tabs: [],
    to: interfacesPaths.packetCapture,
  },
  // Upstream's Diagnostics › Netstat: netstat's statistics, a section a tab.
  netstat: {
    titleKey: 'interfaces.netstat.title',
    viewsKey: 'interfaces.netstat.views',
    tabs: netstatSections.map((section) => ({
      labelKey: `interfaces.netstat.tabs.${section}` as const,
      to: netstatPath(section),
    })),
  },
  settings: {
    titleKey: 'interfaces.settings.title',
    viewsKey: 'interfaces.settings.views',
    tabs: [
      { labelKey: 'interfaces.settings.tabs.general', to: interfacesPaths.settingsGeneral },
      { labelKey: 'interfaces.settings.tabs.ipv6', to: interfacesPaths.settingsIpv6 },
    ],
  },
} satisfies Record<string, InterfacesPageDef>

export type TabbedPageId = keyof typeof tabbedPages
