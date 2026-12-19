import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordMultipleViews, RouteRecordRaw } from 'vue-router'
import { mockSectionNav } from '@/features/mock/routes'
import { framePerPage } from '@/features/app/composables/pageFrame'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { ServicePageId } from './pages'
import { servicesPaths } from './paths'

type LazyComponent = () => Promise<RouteComponent>
type Views = RouteRecordMultipleViews['components']
type ViewProps = NonNullable<RouteRecordMultipleViews['props']>

type Drawers = {
  edit?: LazyComponent
  create?: LazyComponent
  /** Drawers of the tab's tools, at `<path>/<segment>`, e.g. a tester. */
  tools?: Record<string, LazyComponent>
}

/**
 * A tab and the drawers over it: `edit` for a row, `create` for a new one;
 * `nested` for records listed in the tab's rows, under `<path>/<segment>`.
 * Under a page's route (`pageRoutes`), the page has the section's navigation.
 */
function tabRoutes(
  path: string,
  titleKey: ParseKeys,
  view: LazyComponent,
  drawers: Drawers = {},
  nested: Record<string, Drawers> = {},
  { child = false } = {}
): RouteRecordRaw[] {
  // Until the whole section is real, the mock draws its navigation.
  const nav = mockSectionNav('services')
  const components: Views = child ? { default: view } : { section: nav.component, default: view }
  const props: ViewProps = child ? { default: false } : { section: nav.props, default: false }
  const meta = { titleKey }
  const routes: RouteRecordRaw[] = [{ path, components, props, meta }]
  const drawerRoutes = (base: string, { create, edit, tools = {} }: Drawers) => {
    for (const [segment, tool] of Object.entries(tools)) {
      routes.push({
        path: `${base}/${segment}`,
        components: { ...components, detail: tool },
        props: { ...props, detail: false },
        meta,
      })
    }
    if (create) {
      routes.push({
        path: `${base}/create`,
        components: { ...components, detail: create },
        props: { ...props, detail: false },
        meta,
      })
    }
    if (edit) {
      routes.push({
        path: `${base}/edit/:id`,
        components: { ...components, detail: edit },
        props: { ...props, detail: true },
        meta,
      })
    }
  }
  drawerRoutes(path, drawers)
  for (const [segment, more] of Object.entries(nested)) drawerRoutes(`${path}/${segment}`, more)
  return routes
}

/**
 * A page of tabs whose frame (`ServiceFrame`) stays mounted from tab to tab:
 * the frame is the route, the tabs (`tabRoutes`, at their own paths) its
 * children. `first` is where the page itself goes: the page itself, on a page
 * of one tab.
 */
function pageRoutes(
  path: string,
  page: ServicePageId,
  first: string,
  tabs: Parameters<typeof tabRoutes>[]
): RouteRecordRaw {
  const nav = mockSectionNav('services')
  const frame = framePerPage(() => import('./components/ServiceFrame.vue'), { page })
  return {
    path,
    components: { section: nav.component, default: frame },
    props: { section: nav.props, default: false },
    meta: { page: pageKey('services', page) },
    ...(first !== path && { redirect: first }),
    children: [
      ...tabs.flatMap(([tabPath, titleKey, view, drawers = {}, nested = {}]) =>
        tabRoutes(tabPath, titleKey, view, drawers, nested, { child: true })
      ),
    ],
  }
}

const unbound = {
  override: () => import('./unbound/components/OverrideDetail.vue'),
  alias: () => import('./unbound/components/AliasDetail.vue'),
  server: () => import('./unbound/components/ServerDetail.vue'),
  blocklist: () => import('./unbound/components/BlocklistDetail.vue'),
  blocklistTest: () => import('./unbound/components/BlocklistTestDrawer.vue'),
  acl: () => import('./unbound/components/AclDetail.vue'),
}

const kea4 = {
  lease: () => import('./kea/dhcpv4/components/LeaseDetail.vue'),
  subnet: () => import('./kea/dhcpv4/components/SubnetDetail.vue'),
  reservation: () => import('./kea/dhcpv4/components/ReservationDetail.vue'),
  option: () => import('./kea/dhcpv4/components/OptionDetail.vue'),
  peer: () => import('./kea/dhcpv4/components/PeerDetail.vue'),
}

const kea6 = {
  lease: () => import('./kea/dhcpv6/components/LeaseDetail.vue'),
  subnet: () => import('./kea/dhcpv6/components/SubnetDetail.vue'),
  pdPool: () => import('./kea/dhcpv6/components/PdPoolDetail.vue'),
  reservation: () => import('./kea/dhcpv6/components/ReservationDetail.vue'),
  option: () => import('./kea/dhcpv6/components/OptionDetail.vue'),
  peer: () => import('./kea/dhcpv6/components/PeerDetail.vue'),
}

const captivePortal = {
  session: () => import('./captiveportal/components/SessionDetail.vue'),
  zone: () => import('./captiveportal/components/ZoneDetail.vue'),
  voucher: () => import('./captiveportal/components/VoucherDetail.vue'),
  generate: () => import('./captiveportal/components/GenerateVouchers.vue'),
  template: () => import('./captiveportal/components/TemplateDetail.vue'),
}

const dnsmasq = {
  lease: () => import('./dnsmasq/components/LeaseDetail.vue'),
  host: () => import('./dnsmasq/components/HostDetail.vue'),
  domain: () => import('./dnsmasq/components/DomainDetail.vue'),
  range: () => import('./dnsmasq/components/RangeDetail.vue'),
  option: () => import('./dnsmasq/components/OptionDetail.vue'),
  boot: () => import('./dnsmasq/components/BootDetail.vue'),
  tag: () => import('./dnsmasq/components/TagDetail.vue'),
}

const ids = {
  alert: () => import('./ids/components/AlertDetail.vue'),
  rule: () => import('./ids/components/RuleDetail.vue'),
  ruleset: () => import('./ids/components/RulesetDetail.vue'),
  userRule: () => import('./ids/components/UserRuleDetail.vue'),
  policy: () => import('./ids/components/PolicyDetail.vue'),
  adjustment: () => import('./ids/components/AdjustmentDetail.vue'),
}

const radvd = {
  entry: () => import('./radvd/components/EntryDetail.vue'),
}

const dhcrelay = {
  relay: () => import('./dhcrelay/components/RelayDetail.vue'),
  destination: () => import('./dhcrelay/components/DestinationDetail.vue'),
}

const ntpd = {
  peer: () => import('./ntpd/components/PeerDetail.vue'),
  server: () => import('./ntpd/components/ServerDetail.vue'),
}

const monit = {
  status: () => import('./monit/components/StatusDetail.vue'),
  service: () => import('./monit/components/ServiceDetail.vue'),
  test: () => import('./monit/components/TestDetail.vue'),
  alert: () => import('./monit/components/AlertDetail.vue'),
}

export const servicesRoutes: RouteRecordRaw[] = [
  pageRoutes(servicesPaths.status, 'status', servicesPaths.status, [
    [
      servicesPaths.status,
      'services.status.document_title',
      () => import('./status/views/StatusView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.unbound, 'unbound', servicesPaths.unboundOverrides, [
    [
      servicesPaths.unboundOverrides,
      'services.unbound.document_titles.overrides',
      () => import('./unbound/views/OverridesView.vue'),
      { edit: unbound.override, create: unbound.override },
      { aliases: { edit: unbound.alias, create: unbound.alias } },
    ],
    [
      servicesPaths.unboundForwarding,
      'services.unbound.document_titles.forwarding',
      () => import('./unbound/views/ForwardingView.vue'),
      { edit: unbound.server, create: unbound.server },
    ],
    [
      servicesPaths.unboundBlocklists,
      'services.unbound.document_titles.blocklists',
      () => import('./unbound/views/BlocklistsView.vue'),
      {
        edit: unbound.blocklist,
        create: unbound.blocklist,
        tools: { test: unbound.blocklistTest },
      },
    ],
    [
      servicesPaths.unboundAcls,
      'services.unbound.document_titles.acls',
      () => import('./unbound/views/AclsView.vue'),
      { edit: unbound.acl, create: unbound.acl },
    ],
    [
      servicesPaths.unboundStatistics,
      'services.unbound.document_titles.statistics',
      () => import('./unbound/views/StatisticsView.vue'),
    ],
    [
      servicesPaths.unboundSettings,
      'services.unbound.document_titles.settings',
      () => import('./unbound/views/SettingsView.vue'),
    ],
    [
      servicesPaths.unboundLogs,
      'services.unbound.document_titles.logs',
      () => import('./unbound/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.keaDhcpv4, 'keaDhcpv4', servicesPaths.keaDhcpv4Leases, [
    [
      servicesPaths.keaDhcpv4Leases,
      'services.kea.dhcpv4.document_titles.leases',
      () => import('./kea/dhcpv4/views/LeasesView.vue'),
      { edit: kea4.lease },
    ],
    [
      servicesPaths.keaDhcpv4Subnets,
      'services.kea.dhcpv4.document_titles.subnets',
      () => import('./kea/dhcpv4/views/SubnetsView.vue'),
      { edit: kea4.subnet, create: kea4.subnet },
    ],
    [
      servicesPaths.keaDhcpv4Reservations,
      'services.kea.dhcpv4.document_titles.reservations',
      () => import('./kea/dhcpv4/views/ReservationsView.vue'),
      { edit: kea4.reservation, create: kea4.reservation },
    ],
    [
      servicesPaths.keaDhcpv4Options,
      'services.kea.dhcpv4.document_titles.options',
      () => import('./kea/dhcpv4/views/OptionsView.vue'),
      { edit: kea4.option, create: kea4.option },
    ],
    [
      servicesPaths.keaDhcpv4Peers,
      'services.kea.dhcpv4.document_titles.peers',
      () => import('./kea/dhcpv4/views/PeersView.vue'),
      { edit: kea4.peer, create: kea4.peer },
    ],
    [
      servicesPaths.keaDhcpv4Settings,
      'services.kea.dhcpv4.document_titles.settings',
      () => import('./kea/dhcpv4/views/SettingsView.vue'),
    ],
    [
      servicesPaths.keaDhcpv4Logs,
      'services.kea.dhcpv4.document_titles.logs',
      () => import('./kea/dhcpv4/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.keaDhcpv6, 'keaDhcpv6', servicesPaths.keaDhcpv6Leases, [
    [
      servicesPaths.keaDhcpv6Leases,
      'services.kea.dhcpv6.document_titles.leases',
      () => import('./kea/dhcpv6/views/LeasesView.vue'),
      { edit: kea6.lease },
    ],
    [
      servicesPaths.keaDhcpv6Subnets,
      'services.kea.dhcpv6.document_titles.subnets',
      () => import('./kea/dhcpv6/views/SubnetsView.vue'),
      { edit: kea6.subnet, create: kea6.subnet },
    ],
    [
      servicesPaths.keaDhcpv6PdPools,
      'services.kea.dhcpv6.document_titles.pd_pools',
      () => import('./kea/dhcpv6/views/PdPoolsView.vue'),
      { edit: kea6.pdPool, create: kea6.pdPool },
    ],
    [
      servicesPaths.keaDhcpv6Reservations,
      'services.kea.dhcpv6.document_titles.reservations',
      () => import('./kea/dhcpv6/views/ReservationsView.vue'),
      { edit: kea6.reservation, create: kea6.reservation },
    ],
    [
      servicesPaths.keaDhcpv6Options,
      'services.kea.dhcpv6.document_titles.options',
      () => import('./kea/dhcpv6/views/OptionsView.vue'),
      { edit: kea6.option, create: kea6.option },
    ],
    [
      servicesPaths.keaDhcpv6Peers,
      'services.kea.dhcpv6.document_titles.peers',
      () => import('./kea/dhcpv6/views/PeersView.vue'),
      { edit: kea6.peer, create: kea6.peer },
    ],
    [
      servicesPaths.keaDhcpv6Settings,
      'services.kea.dhcpv6.document_titles.settings',
      () => import('./kea/dhcpv6/views/SettingsView.vue'),
    ],
    [
      servicesPaths.keaDhcpv6Logs,
      'services.kea.dhcpv6.document_titles.logs',
      () => import('./kea/dhcpv6/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.keaDdns, 'keaDdns', servicesPaths.keaDdnsSettings, [
    [
      servicesPaths.keaDdnsSettings,
      'services.kea.ddns.document_titles.settings',
      () => import('./kea/ddns/views/SettingsView.vue'),
    ],
    [
      servicesPaths.keaDdnsLogs,
      'services.kea.ddns.document_titles.logs',
      () => import('./kea/ddns/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.captivePortal, 'captivePortal', servicesPaths.captivePortalSessions, [
    [
      servicesPaths.captivePortalSessions,
      'services.captive_portal.document_titles.sessions',
      () => import('./captiveportal/views/SessionsView.vue'),
      { edit: captivePortal.session },
    ],
    [
      servicesPaths.captivePortalZones,
      'services.captive_portal.document_titles.zones',
      () => import('./captiveportal/views/ZonesView.vue'),
      { edit: captivePortal.zone, create: captivePortal.zone },
    ],
    [
      servicesPaths.captivePortalVouchers,
      'services.captive_portal.document_titles.vouchers',
      () => import('./captiveportal/views/VouchersView.vue'),
      { edit: captivePortal.voucher, create: captivePortal.generate },
    ],
    [
      servicesPaths.captivePortalTemplates,
      'services.captive_portal.document_titles.templates',
      () => import('./captiveportal/views/TemplatesView.vue'),
      { edit: captivePortal.template, create: captivePortal.template },
    ],
    [
      servicesPaths.captivePortalLogs,
      'services.captive_portal.document_titles.logs',
      () => import('./captiveportal/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.dnsmasq, 'dnsmasq', servicesPaths.dnsmasqLeases, [
    [
      servicesPaths.dnsmasqLeases,
      'services.dnsmasq.document_titles.leases',
      () => import('./dnsmasq/views/LeasesView.vue'),
      { edit: dnsmasq.lease },
    ],
    [
      servicesPaths.dnsmasqHosts,
      'services.dnsmasq.document_titles.hosts',
      () => import('./dnsmasq/views/HostsView.vue'),
      { edit: dnsmasq.host, create: dnsmasq.host },
    ],
    [
      servicesPaths.dnsmasqDomains,
      'services.dnsmasq.document_titles.domains',
      () => import('./dnsmasq/views/DomainsView.vue'),
      { edit: dnsmasq.domain, create: dnsmasq.domain },
    ],
    [
      servicesPaths.dnsmasqRanges,
      'services.dnsmasq.document_titles.ranges',
      () => import('./dnsmasq/views/RangesView.vue'),
      { edit: dnsmasq.range, create: dnsmasq.range },
    ],
    [
      servicesPaths.dnsmasqOptions,
      'services.dnsmasq.document_titles.options',
      () => import('./dnsmasq/views/OptionsView.vue'),
      { edit: dnsmasq.option, create: dnsmasq.option },
    ],
    [
      servicesPaths.dnsmasqBoot,
      'services.dnsmasq.document_titles.boot',
      () => import('./dnsmasq/views/BootView.vue'),
      { edit: dnsmasq.boot, create: dnsmasq.boot },
    ],
    [
      servicesPaths.dnsmasqTags,
      'services.dnsmasq.document_titles.tags',
      () => import('./dnsmasq/views/TagsView.vue'),
      { edit: dnsmasq.tag, create: dnsmasq.tag },
    ],
    [
      servicesPaths.dnsmasqSettings,
      'services.dnsmasq.document_titles.settings',
      () => import('./dnsmasq/views/SettingsView.vue'),
    ],
    [
      servicesPaths.dnsmasqLogs,
      'services.dnsmasq.document_titles.logs',
      () => import('./dnsmasq/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.ids, 'ids', servicesPaths.idsAlerts, [
    [
      servicesPaths.idsAlerts,
      'services.intrusion_detection.document_titles.alerts',
      () => import('./ids/views/AlertsView.vue'),
      { edit: ids.alert },
    ],
    [
      servicesPaths.idsRules,
      'services.intrusion_detection.document_titles.rules',
      () => import('./ids/views/RulesView.vue'),
      { edit: ids.rule },
    ],
    [
      servicesPaths.idsRulesets,
      'services.intrusion_detection.document_titles.rulesets',
      () => import('./ids/views/RulesetsView.vue'),
      { edit: ids.ruleset },
    ],
    [
      servicesPaths.idsUserRules,
      'services.intrusion_detection.document_titles.user_rules',
      () => import('./ids/views/UserRulesView.vue'),
      { edit: ids.userRule, create: ids.userRule },
    ],
    [
      servicesPaths.idsPolicies,
      'services.intrusion_detection.document_titles.policies',
      () => import('./ids/views/PoliciesView.vue'),
      { edit: ids.policy, create: ids.policy },
    ],
    [
      servicesPaths.idsAdjustments,
      'services.intrusion_detection.document_titles.adjustments',
      () => import('./ids/views/AdjustmentsView.vue'),
      { edit: ids.adjustment, create: ids.adjustment },
    ],
    [
      servicesPaths.idsSettings,
      'services.intrusion_detection.document_titles.settings',
      () => import('./ids/views/SettingsView.vue'),
    ],
    [
      servicesPaths.idsLogs,
      'services.intrusion_detection.document_titles.logs',
      () => import('./ids/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.dhcpRelay, 'dhcpRelay', servicesPaths.dhcpRelayDestinations, [
    [
      servicesPaths.dhcpRelayRelays,
      'services.dhcp_relay.document_titles.relays',
      () => import('./dhcrelay/views/RelaysView.vue'),
      { edit: dhcrelay.relay, create: dhcrelay.relay },
    ],
    [
      servicesPaths.dhcpRelayDestinations,
      'services.dhcp_relay.document_titles.destinations',
      () => import('./dhcrelay/views/DestinationsView.vue'),
      { edit: dhcrelay.destination, create: dhcrelay.destination },
    ],
    [
      servicesPaths.dhcpRelayLogs,
      'services.dhcp_relay.document_titles.logs',
      () => import('./dhcrelay/views/LogsView.vue'),
    ],
  ]),
  pageRoutes(
    servicesPaths.routerAdvertisements,
    'routerAdvertisements',
    servicesPaths.routerAdvertisementsInterfaces,
    [
      [
        servicesPaths.routerAdvertisementsInterfaces,
        'services.router_advertisements.document_titles.interfaces',
        () => import('./radvd/views/EntriesView.vue'),
        { edit: radvd.entry, create: radvd.entry },
      ],
      [
        servicesPaths.routerAdvertisementsLogs,
        'services.router_advertisements.document_titles.logs',
        () => import('./radvd/views/LogsView.vue'),
      ],
    ]
  ),
  pageRoutes(servicesPaths.networkTime, 'networkTime', servicesPaths.networkTimeStatus, [
    [
      servicesPaths.networkTimeStatus,
      'services.network_time.document_titles.status',
      () => import('./ntpd/views/StatusView.vue'),
      { edit: ntpd.peer },
    ],
    [
      servicesPaths.networkTimeGpsStatus,
      'services.network_time.document_titles.gps_status',
      () => import('./ntpd/views/GpsStatusView.vue'),
    ],
    [
      servicesPaths.networkTimeServers,
      'services.network_time.document_titles.servers',
      () => import('./ntpd/views/ServersView.vue'),
      { edit: ntpd.server, create: ntpd.server },
    ],
    [
      servicesPaths.networkTimeSettings,
      'services.network_time.document_titles.settings',
      () => import('./ntpd/views/SettingsView.vue'),
    ],
    [
      servicesPaths.networkTimeGps,
      'services.network_time.document_titles.gps',
      () => import('./ntpd/views/GpsView.vue'),
    ],
    [
      servicesPaths.networkTimePps,
      'services.network_time.document_titles.pps',
      () => import('./ntpd/views/PpsView.vue'),
    ],
  ]),
  pageRoutes(servicesPaths.monit, 'monit', servicesPaths.monitStatus, [
    [
      servicesPaths.monitStatus,
      'services.monit.document_titles.status',
      () => import('./monit/views/StatusView.vue'),
      { edit: monit.status },
    ],
    [
      servicesPaths.monitServices,
      'services.monit.document_titles.services',
      () => import('./monit/views/ServicesView.vue'),
      { edit: monit.service, create: monit.service },
    ],
    [
      servicesPaths.monitTests,
      'services.monit.document_titles.tests',
      () => import('./monit/views/TestsView.vue'),
      { edit: monit.test, create: monit.test },
    ],
    [
      servicesPaths.monitAlerts,
      'services.monit.document_titles.alerts',
      () => import('./monit/views/AlertsView.vue'),
      { edit: monit.alert, create: monit.alert },
    ],
    [
      servicesPaths.monitSettings,
      'services.monit.document_titles.settings',
      () => import('./monit/views/SettingsView.vue'),
    ],
    [
      servicesPaths.monitLogs,
      'services.monit.document_titles.logs',
      () => import('./monit/views/LogsView.vue'),
    ],
  ]),
]
