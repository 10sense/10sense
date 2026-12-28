import { defineAsyncComponent, type Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { ParseKeys } from 'i18next'
import { interfacesPaths } from '@/features/interfaces/paths'
import { firewallPaths } from '@/features/firewall/paths'
import { reportingPaths } from '@/features/reporting/paths'
import { routingPaths } from '@/features/routing/paths'
import { servicesPaths } from '@/features/services/paths'
import { settingsPaths } from '@/features/settings/paths'
import { vpnPaths } from '@/features/vpn/paths'
import type { WidgetOptions } from './options'
import {
  certificatesOptions,
  cpuOptions,
  firewallOptions,
  gatewaysOptions,
  healthGraphOptions,
  leasesOptions,
  liveLogOptions,
  notesOptions,
  thermalSensorsOptions,
  trafficOptions,
} from './schemas'

/**
 * A widget type 10sense draws, under upstream's type id
 * (www/js/widgets/Metadata/*.xml). Its widths are those of upstream's widget
 * class (`getGridOptions`); its heights are rows (rows.ts), where upstream
 * sizes a tile to its content.
 */
export interface WidgetType {
  titleKey: ParseKeys
  component: Component
  /** The 10sense page for upstream's `link`; shown only when the server sends a link. */
  route?: RouteLocationRaw
  /** Height of a tile not resized, in rows (default DEFAULT_ROWS). */
  rows?: number
  /** Least height in rows (default MIN_ROWS). */
  minRows?: number
  minW?: number
  /** Width of a new tile, in columns of 12. */
  w?: number
  /** What the user may set per instance (upstream's getWidgetOptions). */
  options?: WidgetOptions
}

const widget = (load: () => Promise<{ default: Component }>) => defineAsyncComponent(load)

export const widgetTypes: Record<string, WidgetType> = {
  systeminformation: {
    titleKey: 'dashboard.system_information.title',
    component: widget(() => import('./SystemInformationWidget.vue')),
    rows: 8,
  },
  interfaces: {
    titleKey: 'dashboard.interfaces.title',
    component: widget(() => import('./InterfacesWidget.vue')),
    rows: 5,
    route: interfacesPaths.interfaces,
  },
  gateways: {
    titleKey: 'dashboard.gateways.title',
    component: widget(() => import('./GatewaysWidget.vue')),
    route: routingPaths.gateways,
    options: gatewaysOptions,
  },
  services: {
    titleKey: 'dashboard.services.title',
    component: widget(() => import('./ServicesWidget.vue')),
    rows: 6,
    route: servicesPaths.status,
  },
  carp: {
    titleKey: 'dashboard.carp.title',
    component: widget(() => import('./CarpWidget.vue')),
    rows: 3,
    route: interfacesPaths.vipStatus,
  },
  ipsecleases: {
    titleKey: 'dashboard.ipsec_leases.title',
    component: widget(() => import('./IpsecLeasesWidget.vue')),
    rows: 3,
    route: vpnPaths.statusIpsecLeases,
  },
  ipsectunnels: {
    titleKey: 'dashboard.ipsec_tunnels.title',
    component: widget(() => import('./IpsecTunnelsWidget.vue')),
    rows: 3,
    route: vpnPaths.statusIpsec,
  },
  // Upstream's id, capital W and all.
  Wireguard: {
    titleKey: 'dashboard.wireguard.title',
    component: widget(() => import('./WireguardWidget.vue')),
    rows: 3,
    route: vpnPaths.statusWireguard,
  },
  openvpnclients: {
    titleKey: 'dashboard.openvpn_clients.title',
    component: widget(() => import('./OpenvpnClientsWidget.vue')),
    rows: 3,
    route: vpnPaths.statusOpenvpn,
  },
  openvpnservers: {
    titleKey: 'dashboard.openvpn_servers.title',
    component: widget(() => import('./OpenvpnServersWidget.vue')),
    rows: 3,
    route: vpnPaths.statusOpenvpn,
  },
  kealeases: {
    titleKey: 'dashboard.kea_leases.title',
    component: widget(() => import('./KeaLeasesWidget.vue')),
    route: servicesPaths.keaDhcpv4Leases,
    options: leasesOptions,
  },
  dnsmasqleases: {
    titleKey: 'dashboard.dnsmasq_leases.title',
    component: widget(() => import('./DnsmasqLeasesWidget.vue')),
    route: servicesPaths.dnsmasqLeases,
    options: leasesOptions,
  },
  certificates: {
    titleKey: 'dashboard.certificates.title',
    component: widget(() => import('./CertificatesWidget.vue')),
    route: settingsPaths.certificates,
    options: certificatesOptions,
  },
  monit: {
    titleKey: 'dashboard.monit.title',
    component: widget(() => import('./MonitWidget.vue')),
    route: servicesPaths.monitStatus,
  },
  // The gauges (BaseGaugeWidget) may be a single column wide.
  memory: {
    titleKey: 'dashboard.memory.title',
    component: widget(() => import('./MemoryWidget.vue')),
    minW: 1,
  },
  disk: {
    titleKey: 'dashboard.disk.title',
    component: widget(() => import('./DiskWidget.vue')),
    minW: 1,
  },
  swap: {
    titleKey: 'dashboard.swap.title',
    component: widget(() => import('./SwapWidget.vue')),
    minW: 1,
  },
  mbuf: {
    titleKey: 'dashboard.mbuf.title',
    component: widget(() => import('./MbufWidget.vue')),
    minW: 1,
  },
  firewallstates: {
    titleKey: 'dashboard.firewall_states.title',
    component: widget(() => import('./FirewallStatesWidget.vue')),
    minW: 1,
  },
  thermalsensors: {
    titleKey: 'dashboard.thermal_sensors.title',
    component: widget(() => import('./ThermalSensorsWidget.vue')),
    options: thermalSensorsOptions,
  },
  cpu: {
    titleKey: 'dashboard.cpu.title',
    component: widget(() => import('./CpuWidget.vue')),
    rows: 3,
    minRows: 3,
    options: cpuOptions,
  },
  traffic: {
    titleKey: 'dashboard.traffic_graph.title',
    component: widget(() => import('./TrafficWidget.vue')),
    rows: 6,
    minRows: 3,
    route: reportingPaths.trafficGraph,
    options: trafficOptions,
  },
  interfacestatistics: {
    titleKey: 'dashboard.interface_statistics.title',
    component: widget(() => import('./InterfaceStatisticsWidget.vue')),
    minRows: 3,
  },
  firewall: {
    titleKey: 'dashboard.firewall.title',
    component: widget(() => import('./FirewallWidget.vue')),
    rows: 6,
    minRows: 3,
    route: firewallPaths.logFilesLive,
    options: firewallOptions,
  },
  livelog: {
    titleKey: 'dashboard.live_log.title',
    component: widget(() => import('./LiveLogWidget.vue')),
    rows: 8,
    // Each instance links to the page of its own log (LiveLogWidget).
    options: liveLogOptions,
  },
  announcements: {
    titleKey: 'dashboard.announcements.title',
    component: widget(() => import('./AnnouncementsWidget.vue')),
    rows: 5,
  },
  picture: {
    titleKey: 'dashboard.picture.title',
    component: widget(() => import('./PictureWidget.vue')),
    route: settingsPaths.generalAppearance,
  },
  notes: {
    titleKey: 'dashboard.notes.title',
    component: widget(() => import('./NotesWidget.vue')),
    rows: 3,
    options: notesOptions,
  },
  healthgraph: {
    titleKey: 'dashboard.health_graph.title',
    component: widget(() => import('./HealthGraphWidget.vue')),
    rows: 5,
    minRows: 3,
    route: reportingPaths.healthGraphs,
    minW: 3,
    w: 4,
    options: healthGraphOptions,
  },
}

/** Upstream's WidgetInstance.createGridItem: every tile is at least two columns wide. */
export const MIN_W = 2
