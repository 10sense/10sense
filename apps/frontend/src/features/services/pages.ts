import type { ParseKeys } from 'i18next'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { servicesPaths } from './paths'
import { captivePortalSource } from './captiveportal/sources'
import { dhcRelaySource } from './dhcrelay/sources'
import { dnsmasqSource } from './dnsmasq/sources'
import { idsSource } from './ids/sources'
import { keaSource } from './kea/sources'
import { monitSource } from './monit/sources'
import { radvdSource } from './radvd/sources'
import { unboundBlocklistsSource, unboundSource } from './unbound/sources'

interface ServicePageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey: ParseKeys
  /** What a page applies: see `Source`. A page without any applies on save. */
  sources?: readonly Source[]
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The real pages of the section and their tabs. */
export const servicePages = {
  /** One view: no tabs. */
  status: {
    titleKey: 'services.status.title',
    viewsKey: 'services.status.views',
    tabs: [],
  },
  unbound: {
    titleKey: 'services.unbound.title',
    sources: [unboundSource, unboundBlocklistsSource],
    viewsKey: 'services.unbound.views',
    tabs: [
      { labelKey: 'services.unbound.tabs.overrides', to: servicesPaths.unboundOverrides },
      { labelKey: 'services.unbound.tabs.forwarding', to: servicesPaths.unboundForwarding },
      { labelKey: 'services.unbound.tabs.blocklists', to: servicesPaths.unboundBlocklists },
      { labelKey: 'services.unbound.tabs.acls', to: servicesPaths.unboundAcls },
      { labelKey: 'services.unbound.tabs.statistics', to: servicesPaths.unboundStatistics },
      { labelKey: 'services.unbound.tabs.settings', to: servicesPaths.unboundSettings },
      { labelKey: 'services.unbound.tabs.logs', to: servicesPaths.unboundLogs },
    ],
  },
  keaDhcpv4: {
    titleKey: 'services.kea.dhcpv4.title',
    sources: [keaSource],
    viewsKey: 'services.kea.dhcpv4.views',
    tabs: [
      { labelKey: 'services.kea.dhcpv4.tabs.leases', to: servicesPaths.keaDhcpv4Leases },
      { labelKey: 'services.kea.dhcpv4.tabs.subnets', to: servicesPaths.keaDhcpv4Subnets },
      {
        labelKey: 'services.kea.dhcpv4.tabs.reservations',
        to: servicesPaths.keaDhcpv4Reservations,
      },
      { labelKey: 'services.kea.dhcpv4.tabs.options', to: servicesPaths.keaDhcpv4Options },
      { labelKey: 'services.kea.dhcpv4.tabs.peers', to: servicesPaths.keaDhcpv4Peers },
      { labelKey: 'services.kea.dhcpv4.tabs.settings', to: servicesPaths.keaDhcpv4Settings },
      { labelKey: 'services.kea.dhcpv4.tabs.logs', to: servicesPaths.keaDhcpv4Logs },
    ],
  },
  keaDhcpv6: {
    titleKey: 'services.kea.dhcpv6.title',
    sources: [keaSource],
    viewsKey: 'services.kea.dhcpv6.views',
    tabs: [
      { labelKey: 'services.kea.dhcpv6.tabs.leases', to: servicesPaths.keaDhcpv6Leases },
      { labelKey: 'services.kea.dhcpv6.tabs.subnets', to: servicesPaths.keaDhcpv6Subnets },
      { labelKey: 'services.kea.dhcpv6.tabs.pd_pools', to: servicesPaths.keaDhcpv6PdPools },
      {
        labelKey: 'services.kea.dhcpv6.tabs.reservations',
        to: servicesPaths.keaDhcpv6Reservations,
      },
      { labelKey: 'services.kea.dhcpv6.tabs.options', to: servicesPaths.keaDhcpv6Options },
      { labelKey: 'services.kea.dhcpv6.tabs.peers', to: servicesPaths.keaDhcpv6Peers },
      { labelKey: 'services.kea.dhcpv6.tabs.settings', to: servicesPaths.keaDhcpv6Settings },
      { labelKey: 'services.kea.dhcpv6.tabs.logs', to: servicesPaths.keaDhcpv6Logs },
    ],
  },
  keaDdns: {
    titleKey: 'services.kea.ddns.title',
    sources: [keaSource],
    viewsKey: 'services.kea.ddns.views',
    tabs: [
      { labelKey: 'services.kea.ddns.tabs.settings', to: servicesPaths.keaDdnsSettings },
      { labelKey: 'services.kea.ddns.tabs.logs', to: servicesPaths.keaDdnsLogs },
    ],
  },
  captivePortal: {
    titleKey: 'services.captive_portal.title',
    sources: [captivePortalSource],
    viewsKey: 'services.captive_portal.views',
    tabs: [
      {
        labelKey: 'services.captive_portal.tabs.sessions',
        to: servicesPaths.captivePortalSessions,
      },
      { labelKey: 'services.captive_portal.tabs.zones', to: servicesPaths.captivePortalZones },
      {
        labelKey: 'services.captive_portal.tabs.vouchers',
        to: servicesPaths.captivePortalVouchers,
      },
      {
        labelKey: 'services.captive_portal.tabs.templates',
        to: servicesPaths.captivePortalTemplates,
      },
      { labelKey: 'services.captive_portal.tabs.logs', to: servicesPaths.captivePortalLogs },
    ],
  },
  dnsmasq: {
    titleKey: 'services.dnsmasq.title',
    sources: [dnsmasqSource],
    viewsKey: 'services.dnsmasq.views',
    tabs: [
      { labelKey: 'services.dnsmasq.tabs.leases', to: servicesPaths.dnsmasqLeases },
      { labelKey: 'services.dnsmasq.tabs.hosts', to: servicesPaths.dnsmasqHosts },
      { labelKey: 'services.dnsmasq.tabs.domains', to: servicesPaths.dnsmasqDomains },
      { labelKey: 'services.dnsmasq.tabs.ranges', to: servicesPaths.dnsmasqRanges },
      { labelKey: 'services.dnsmasq.tabs.options', to: servicesPaths.dnsmasqOptions },
      { labelKey: 'services.dnsmasq.tabs.boot', to: servicesPaths.dnsmasqBoot },
      { labelKey: 'services.dnsmasq.tabs.tags', to: servicesPaths.dnsmasqTags },
      { labelKey: 'services.dnsmasq.tabs.settings', to: servicesPaths.dnsmasqSettings },
      { labelKey: 'services.dnsmasq.tabs.logs', to: servicesPaths.dnsmasqLogs },
    ],
  },
  ids: {
    titleKey: 'services.intrusion_detection.title',
    sources: [idsSource],
    viewsKey: 'services.intrusion_detection.views',
    tabs: [
      { labelKey: 'services.intrusion_detection.tabs.alerts', to: servicesPaths.idsAlerts },
      { labelKey: 'services.intrusion_detection.tabs.rulesets', to: servicesPaths.idsRulesets },
      { labelKey: 'services.intrusion_detection.tabs.rules', to: servicesPaths.idsRules },
      {
        labelKey: 'services.intrusion_detection.tabs.user_rules',
        to: servicesPaths.idsUserRules,
      },
      { labelKey: 'services.intrusion_detection.tabs.policies', to: servicesPaths.idsPolicies },
      {
        labelKey: 'services.intrusion_detection.tabs.adjustments',
        to: servicesPaths.idsAdjustments,
      },
      { labelKey: 'services.intrusion_detection.tabs.settings', to: servicesPaths.idsSettings },
      { labelKey: 'services.intrusion_detection.tabs.logs', to: servicesPaths.idsLogs },
    ],
  },
  dhcpRelay: {
    titleKey: 'services.dhcp_relay.title',
    sources: [dhcRelaySource],
    viewsKey: 'services.dhcp_relay.views',
    tabs: [
      {
        labelKey: 'services.dhcp_relay.tabs.destinations',
        to: servicesPaths.dhcpRelayDestinations,
      },
      { labelKey: 'services.dhcp_relay.tabs.relays', to: servicesPaths.dhcpRelayRelays },
      { labelKey: 'services.dhcp_relay.tabs.logs', to: servicesPaths.dhcpRelayLogs },
    ],
  },
  routerAdvertisements: {
    titleKey: 'services.router_advertisements.title',
    sources: [radvdSource],
    viewsKey: 'services.router_advertisements.views',
    tabs: [
      {
        labelKey: 'services.router_advertisements.tabs.interfaces',
        to: servicesPaths.routerAdvertisementsInterfaces,
      },
      {
        labelKey: 'services.router_advertisements.tabs.logs',
        to: servicesPaths.routerAdvertisementsLogs,
      },
    ],
  },
  monit: {
    titleKey: 'services.monit.title',
    sources: [monitSource],
    viewsKey: 'services.monit.views',
    tabs: [
      { labelKey: 'services.monit.tabs.status', to: servicesPaths.monitStatus },
      { labelKey: 'services.monit.tabs.services', to: servicesPaths.monitServices },
      { labelKey: 'services.monit.tabs.tests', to: servicesPaths.monitTests },
      { labelKey: 'services.monit.tabs.alerts', to: servicesPaths.monitAlerts },
      { labelKey: 'services.monit.tabs.settings', to: servicesPaths.monitSettings },
      { labelKey: 'services.monit.tabs.logs', to: servicesPaths.monitLogs },
    ],
  },
  /** Upstream's Network Time pages; each tab applies on save. */
  networkTime: {
    titleKey: 'services.network_time.title',
    viewsKey: 'services.network_time.views',
    tabs: [
      { labelKey: 'services.network_time.tabs.status', to: servicesPaths.networkTimeStatus },
      { labelKey: 'services.network_time.tabs.gps_status', to: servicesPaths.networkTimeGpsStatus },
      { labelKey: 'services.network_time.tabs.servers', to: servicesPaths.networkTimeServers },
      { labelKey: 'services.network_time.tabs.settings', to: servicesPaths.networkTimeSettings },
      { labelKey: 'services.network_time.tabs.gps', to: servicesPaths.networkTimeGps },
      { labelKey: 'services.network_time.tabs.pps', to: servicesPaths.networkTimePps },
    ],
  },
} satisfies Record<string, ServicePageDef>

export type ServicePageId = keyof typeof servicePages
