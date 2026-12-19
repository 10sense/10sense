import type { ParseKeys } from 'i18next'
import type {
  RouteComponent,
  RouteLocationNormalized,
  RouteRecordMultipleViews,
  RouteRecordRaw,
} from 'vue-router'
import { framePerPage, withActions } from '@/features/app/composables/pageFrame'
import { mockSectionNav } from '@/features/mock/routes'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { VpnPageId } from './pages'
import { vpnPaths, type ConnectionPart } from './paths'

const param = (route: RouteLocationNormalized, name: string) => {
  const value = route.params[name]
  return typeof value === 'string' ? value : undefined
}

// Until the whole section is real, the mock draws its navigation.
const frame = () => mockSectionNav('vpn')

type LazyComponent = () => Promise<RouteComponent>
type Views = NonNullable<RouteRecordMultipleViews['components']>
type ViewProps = Exclude<RouteRecordMultipleViews['props'], boolean | undefined>

/**
 * The views of a tab's routes: under a page's route (`pageRoutes`), the page
 * has the section's navigation.
 */
function tabViews(view: LazyComponent, child: boolean): { components: Views; props: ViewProps } {
  const nav = frame()
  return child
    ? { components: { default: view }, props: { default: false } }
    : {
        components: { section: nav.component, default: view },
        props: { section: nav.props, default: false },
      }
}

type Drawers = { edit?: LazyComponent; create?: LazyComponent; props?: object }

/**
 * A tab and the drawers over it: `edit` for a row (its id as the prop `id`),
 * `create` for a new one; `nested` for records listed in the tab's rows, under
 * `<path>/<segment>` and opened by id at `<path>/<segment>/<id>`.
 */
function tabRoutes(
  path: string,
  titleKey: ParseKeys,
  view: LazyComponent,
  drawers: Drawers = {},
  nested: Record<string, { edit: LazyComponent; props?: object }> = {},
  { child = false } = {}
): RouteRecordRaw[] {
  const { components, props } = tabViews(view, child)
  const meta = { titleKey }
  const routes: RouteRecordRaw[] = [{ path, components, props, meta }]
  const extra = drawers.props ?? {}
  if (drawers.create) {
    routes.push({
      path: `${path}/create`,
      components: { ...components, detail: drawers.create },
      props: { ...props, detail: extra },
      meta,
    })
  }
  if (drawers.edit) {
    routes.push({
      path: `${path}/edit/:id`,
      components: { ...components, detail: drawers.edit },
      props: {
        ...props,
        detail: (route: RouteLocationNormalized) => ({ ...extra, id: param(route, 'id') }),
      },
      meta,
    })
  }
  for (const [segment, drawer] of Object.entries(nested)) {
    routes.push({
      path: `${path}/${segment}/:id`,
      components: { ...components, detail: drawer.edit },
      props: {
        ...props,
        detail: (route: RouteLocationNormalized) => ({
          ...(drawer.props ?? {}),
          id: param(route, 'id'),
        }),
      },
      meta,
    })
  }
  return routes
}

const wireguard = {
  instance: () => import('./wireguard/components/InstanceDetail.vue'),
  peer: () => import('./wireguard/components/PeerDetail.vue'),
  actions: () => import('./wireguard/components/WireguardActions.vue'),
}

const openvpn = {
  instance: () => import('./openvpn/components/InstanceDetail.vue'),
  override: () => import('./openvpn/components/OverrideDetail.vue'),
  staticKey: () => import('./openvpn/components/StaticKeyDetail.vue'),
}

const ipsecDatabases = {
  sad: () => import('./ipsec-databases/components/SadDetail.vue'),
  spd: () => import('./ipsec-databases/components/SpdDetail.vue'),
}

const status = {
  wireguard: () => import('./status/components/WireguardDetail.vue'),
  openvpnSession: () => import('./status/components/OpenvpnSessionDetail.vue'),
  ipsecSession: () => import('./status/components/IpsecSessionDetail.vue'),
}

const ipsec = {
  connection: () => import('./ipsec/components/ConnectionDetail.vue'),
  local: () => import('./ipsec/components/LocalDetail.vue'),
  remote: () => import('./ipsec/components/RemoteDetail.vue'),
  child: () => import('./ipsec/components/ChildDetail.vue'),
  pool: () => import('./ipsec/components/PoolDetail.vue'),
  preSharedKey: () => import('./ipsec/components/PreSharedKeyDetail.vue'),
  keyPair: () => import('./ipsec/components/KeyPairDetail.vue'),
  vti: () => import('./ipsec/components/VtiDetail.vue'),
  manualSpd: () => import('./ipsec/components/ManualSpdDetail.vue'),
  actions: () => import('./ipsec/components/IpsecActions.vue'),
}

/**
 * The drawers of a connection's parts, over the connections tab:
 * `<connection>/<part>/create` and `<connection>/<part>/edit/<id>`, each given
 * the connection as the prop `connection`.
 */
function connectionPartRoutes(view: LazyComponent, { child = false } = {}): RouteRecordRaw[] {
  const { components, props } = tabViews(view, child)
  const meta = { titleKey: 'vpn.ipsec.document_titles.connections' as ParseKeys }
  const base = `${vpnPaths.ipsecConnections}/edit/:connection`
  const parts: [ConnectionPart, LazyComponent][] = [
    ['local', ipsec.local],
    ['remote', ipsec.remote],
    ['child', ipsec.child],
  ]
  return parts.flatMap(([part, drawer]) => [
    {
      path: `${base}/${part}/create`,
      components: { ...components, detail: drawer },
      props: {
        ...props,
        detail: (route: RouteLocationNormalized) => ({ connection: param(route, 'connection') }),
      },
      meta,
    },
    {
      path: `${base}/${part}/edit/:id`,
      components: { ...components, detail: drawer },
      props: {
        ...props,
        detail: (route: RouteLocationNormalized) => ({
          connection: param(route, 'connection'),
          id: param(route, 'id'),
        }),
      },
      meta,
    },
  ])
}

/**
 * A page of tabs whose frame stays mounted from tab to tab: the frame is the
 * route, the tabs (`tabRoutes`, at their own paths) its children.
 */
function pageRoutes(
  path: string,
  page: VpnPageId,
  first: string,
  children: RouteRecordRaw[]
): RouteRecordRaw {
  const nav = frame()
  return {
    path,
    components: {
      section: nav.component,
      default: framePerPage(() => import('./components/VpnFrame.vue'), { page }),
    },
    props: { section: nav.props, default: false },
    meta: { page: pageKey('vpn', page) },
    redirect: first,
    children,
  }
}

const child = { child: true }

export const vpnRoutes: RouteRecordRaw[] = [
  pageRoutes('/vpn/status', 'status', vpnPaths.statusWireguard, [
    ...tabRoutes(
      vpnPaths.statusWireguard,
      'vpn.status.document_titles.wireguard',
      () => import('./status/views/WireguardView.vue'),
      { edit: status.wireguard },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.statusOpenvpn,
      'vpn.status.document_titles.openvpn',
      () => import('./status/views/OpenvpnSessionsView.vue'),
      { edit: status.openvpnSession },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.statusOpenvpnRoutes,
      'vpn.status.document_titles.openvpn_routes',
      () => import('./status/views/OpenvpnRoutesView.vue'),
      {},
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.statusIpsec,
      'vpn.status.document_titles.ipsec',
      () => import('./status/views/IpsecSessionsView.vue'),
      { edit: status.ipsecSession },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.statusIpsecLeases,
      'vpn.status.document_titles.ipsec_leases',
      () => import('./status/views/IpsecLeasesView.vue'),
      {},
      {},
      child
    ),
  ]),

  pageRoutes(vpnPaths.wireguard, 'wireguard', vpnPaths.wireguardInstances, [
    ...withActions(
      wireguard.actions,
      tabRoutes(
        vpnPaths.wireguardInstances,
        'vpn.wireguard.document_titles.instances',
        () => import('./wireguard/views/InstancesView.vue'),
        { edit: wireguard.instance, create: wireguard.instance },
        { peers: { edit: wireguard.peer, props: { closeTo: vpnPaths.wireguardInstances } } },
        child
      )
    ),
    ...withActions(
      wireguard.actions,
      tabRoutes(
        vpnPaths.wireguardPeers,
        'vpn.wireguard.document_titles.peers',
        () => import('./wireguard/views/PeersView.vue'),
        {
          edit: wireguard.peer,
          create: wireguard.peer,
          props: { closeTo: vpnPaths.wireguardPeers },
        },
        {},
        child
      )
    ),
    ...tabRoutes(
      vpnPaths.wireguardLogs,
      'vpn.wireguard.document_titles.logs',
      () => import('./wireguard/views/LogsView.vue'),
      {},
      {},
      child
    ),
  ]),

  pageRoutes(vpnPaths.openvpn, 'openvpn', vpnPaths.openvpnInstances, [
    ...tabRoutes(
      vpnPaths.openvpnInstances,
      'vpn.openvpn.document_titles.instances',
      () => import('./openvpn/views/InstancesView.vue'),
      { edit: openvpn.instance, create: openvpn.instance },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.openvpnOverrides,
      'vpn.openvpn.document_titles.overrides',
      () => import('./openvpn/views/OverridesView.vue'),
      { edit: openvpn.override, create: openvpn.override },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.openvpnStaticKeys,
      'vpn.openvpn.document_titles.static_keys',
      () => import('./openvpn/views/StaticKeysView.vue'),
      { edit: openvpn.staticKey, create: openvpn.staticKey },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.openvpnExport,
      'vpn.openvpn.document_titles.export',
      () => import('./openvpn/views/ClientExportView.vue'),
      {},
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.openvpnLogs,
      'vpn.openvpn.document_titles.logs',
      () => import('./openvpn/views/LogsView.vue'),
      {},
      {},
      child
    ),
  ]),

  pageRoutes(vpnPaths.ipsec, 'ipsec', vpnPaths.ipsecConnections, [
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecConnections,
        'vpn.ipsec.document_titles.connections',
        () => import('./ipsec/views/ConnectionsView.vue'),
        { edit: ipsec.connection, create: ipsec.connection },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      connectionPartRoutes(() => import('./ipsec/views/ConnectionsView.vue'), child)
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecPools,
        'vpn.ipsec.document_titles.pools',
        () => import('./ipsec/views/PoolsView.vue'),
        { edit: ipsec.pool, create: ipsec.pool },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecPsks,
        'vpn.ipsec.document_titles.psks',
        () => import('./ipsec/views/PreSharedKeysView.vue'),
        { edit: ipsec.preSharedKey, create: ipsec.preSharedKey },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecKeyPairs,
        'vpn.ipsec.document_titles.key_pairs',
        () => import('./ipsec/views/KeyPairsView.vue'),
        { edit: ipsec.keyPair, create: ipsec.keyPair },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecVtis,
        'vpn.ipsec.document_titles.vtis',
        () => import('./ipsec/views/VtisView.vue'),
        { edit: ipsec.vti, create: ipsec.vti },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecManualSpds,
        'vpn.ipsec.document_titles.manual_spds',
        () => import('./ipsec/views/ManualSpdsView.vue'),
        { edit: ipsec.manualSpd, create: ipsec.manualSpd },
        {},
        child
      )
    ),
    ...withActions(
      ipsec.actions,
      tabRoutes(
        vpnPaths.ipsecSettings,
        'vpn.ipsec.document_titles.settings',
        () => import('./ipsec/views/SettingsView.vue'),
        {},
        {},
        child
      )
    ),
    ...tabRoutes(
      vpnPaths.ipsecLogs,
      'vpn.ipsec.document_titles.logs',
      () => import('./ipsec/views/LogsView.vue'),
      {},
      {},
      child
    ),
  ]),

  pageRoutes(vpnPaths.ipsecDatabases, 'ipsecDatabases', vpnPaths.ipsecSad, [
    ...tabRoutes(
      vpnPaths.ipsecSad,
      'vpn.ipsec_databases.document_titles.sad',
      () => import('./ipsec-databases/views/SadView.vue'),
      { edit: ipsecDatabases.sad },
      {},
      child
    ),
    ...tabRoutes(
      vpnPaths.ipsecSpd,
      'vpn.ipsec_databases.document_titles.spd',
      () => import('./ipsec-databases/views/SpdView.vue'),
      { edit: ipsecDatabases.spd },
      {},
      child
    ),
  ]),
]
