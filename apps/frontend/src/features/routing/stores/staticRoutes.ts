import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/modelSchema'
import {
  EcmpStatusSchema,
  RouteActionResultSchema,
  RouteSearchSchema,
  type RouteSearchRow,
} from '@shared/zod/routing/route.dto'
import { msg } from '@shared/i18n/message'
import {
  actionSlice,
  applySlice,
  listSlice,
  modelCheck,
  modelEditorSlice,
  notifyBatch,
  selectionSlice,
  type Batch,
} from '@/store/slices'
import { routeModel } from '../models'

// Static routes (OPNsense\Routes\Api\RoutesController).
//
// Upstream notes:
// - searchrouteAction sorts by "description", but the field is `descr`, so
//   the default order is the config order.
// - toggleroute/delroute look up one node before calling toggleBase/delBase,
//   so the bases' comma-separated multi-UUID form fails there. Bulk actions
//   are one request per route (upstream's grid disables batch actions).
// - Route.php accepts an IPv4 network through an IPv6 gateway (RFC 5549), so
//   the firewall's check does not flag that pair.

export interface StaticRoute {
  id: string
  network: string
  /** Gateway name. */
  gateway: string
  /** Display text for the list, e.g. "WAN_DHCP - 10.11.70.1". */
  gatewayLabel: string
  description: string
  disabled: boolean
}

export type RouteFamily = 'all' | 'inet' | 'inet6'

const isIpv6 = (network: string) => network.includes(':')

/** How a route is named in messages: its description, else its network. */
export function routeLabel(route: { description: string; network: string }): string {
  return route.description || route.network
}

function toRoute(row: RouteSearchRow): StaticRoute {
  return {
    id: row.uuid,
    network: row.network,
    gateway: row.gateway,
    // `%gateway` is absent for routes without a gateway match; show the name.
    gatewayLabel: row['%gateway'] || row.gateway,
    description: row.descr ?? '',
    disabled: row.enabled !== '1',
  }
}

export const useStaticRoutesStore = defineStore('routing/static-routes', () => {
  /** Whether ECMP (net.route.multipath) is on; null when unknown. */
  const ecmpEnabled = ref<boolean | null>(null)

  const list = listSlice<StaticRoute>({
    loadFailed: msg('routing.routes.errors.load'),
    async fetch() {
      const { rows } = RouteSearchSchema.parse(await getJson('/routes/routes/searchroute'))
      const routes = rows.map(toRoute)
      // ECMP only matters for networks with several routes (see
      // `sharedNetworks`), so skip the request otherwise. It is also absent on
      // some firewall versions (404 on 26.1), where the state stays unknown.
      const networks = routes.map((r) => r.network)
      if (new Set(networks).size === networks.length) {
        ecmpEnabled.value = null
      } else {
        try {
          const { status } = EcmpStatusSchema.parse(await getJson('/routes/routes/ecmp_enabled'))
          ecmpEnabled.value = status === 'failed' ? null : status === 'on'
        } catch {
          ecmpEnabled.value = null
        }
      }
      return routes
    },
  })

  /** Networks with more than one route: they need ECMP to all be used. */
  const sharedNetworks = computed(() => {
    const seen = new Map<string, number>()
    for (const r of list.rows) seen.set(r.network, (seen.get(r.network) ?? 0) + 1)
    return [...seen].filter(([, count]) => count > 1).map(([network]) => network)
  })

  const family = ref<RouteFamily>('all')

  const familyCounts = computed(() => ({
    all: list.rows.length,
    inet: list.rows.filter((r) => !isIpv6(r.network)).length,
    inet6: list.rows.filter((r) => isIpv6(r.network)).length,
  }))

  const filtered = computed(() =>
    list.rows.filter((r) => {
      if (family.value === 'inet') return !isIpv6(r.network)
      if (family.value === 'inet6') return isIpv6(r.network)
      return true
    })
  )

  const filtersActive = computed(() => family.value !== 'all')

  // Manage mode. Only visible rows stay selected, so bulk actions never hit
  // hidden routes.
  const selection = selectionSlice(filtered, (r: StaticRoute) => r.id)

  // Saved but not applied (reconfigure). Separate from the gateways' apply:
  // routes have their own reconfigure endpoint.
  const apply = applySlice({
    applied: 'routing.routes.apply.applied',
    id: 'apply:routes',
    run: () => postJson('/routes/routes/reconfigure'),
    storageKey: '10sense.routing.routes.pending',
  })

  async function changed() {
    apply.mark()
    await list.load()
  }

  /**
   * One request per route. Successes are notified (a partial failure as
   * "x of y"); the list reloads either way. Returns `[]` when the firewall
   * refused one, so the action's own sentence says it; a failed request throws.
   */
  async function eachRoute(
    ids: string[],
    verb: Batch['verb'],
    request: (id: string) => Promise<unknown>,
    ok: (result: string) => boolean
  ) {
    // Named before the reload, which drops removed routes from the list.
    const names = new Map(list.rows.map((r) => [r.id, r.network]))
    const done: string[] = []
    let failed = 0
    let thrown: unknown
    for (const id of ids) {
      try {
        const { result } = RouteActionResultSchema.parse(await request(id))
        if (ok(result)) done.push(id)
        else failed++
      } catch (error) {
        thrown ??= error
        failed++
      }
    }
    if (done.length > 0) apply.mark()
    await list.load()
    const changedNames = done.map((id) => names.get(id) ?? id)
    notifyBatch({ keys: 'routing.routes.batch', verb, changed: changedNames, failed })
    if (thrown) throw thrown
    if (failed > 0) return []
  }

  /** Enables or disables routes, from manage mode. */
  const toggle = actionSlice<[ids: string[], enabled: boolean]>({
    failed: (_, enabled) =>
      msg(enabled ? 'routing.routes.errors.enable' : 'routing.routes.errors.disable'),
    run: (ids, enabled) =>
      eachRoute(
        ids,
        enabled ? 'enabled' : 'disabled',
        (uuid) =>
          postJson(
            '/routes/routes/toggleroute/{uuid}/{enabled}',
            {},
            { uuid, enabled: enabled ? '1' : '0' }
          ),
        (result) => result !== 'failed'
      ),
  })

  /** Removes routes, from manage mode. */
  const removeMany = actionSlice<[ids: string[]]>({
    failed: (ids) =>
      msg(ids.length === 1 ? 'routing.routes.errors.remove_one' : 'routing.routes.errors.remove'),
    run: (ids) =>
      eachRoute(
        ids,
        'removed',
        (uuid) => postJson('/routes/routes/delroute/{uuid}', {}, { uuid }),
        (result) => result === 'deleted'
      ),
  })

  /** Removes the route of the drawer. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: msg('routing.routes.errors.remove_one'),
    done: (_, name) => msg('routing.routes.batch.removed', { count: 1, name }),
    async run(uuid) {
      const { result } = RouteActionResultSchema.parse(
        await postJson('/routes/routes/delroute/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(routeModel),
    verify: modelCheck({ module: 'routes', controller: 'routes', path: 'route' }),
    node: 'route',
    get: (id) =>
      id
        ? getJson('/routes/routes/getroute/{uuid}', { uuid: id })
        : getJson('/routes/routes/getroute'),
    set: (id, body) =>
      id
        ? postJson('/routes/routes/setroute/{uuid}', body, { uuid: id })
        : postJson('/routes/routes/addroute', body),
    errors: {
      load: msg('routing.routes.errors.load_one'),
      save: msg('routing.routes.errors.save'),
      rejected: msg('routing.routes.errors.rejected'),
    },
    notify: { created: 'routing.routes.notify.created', saved: 'routing.routes.notify.saved' },
    describe: (form) =>
      routeLabel({ description: String(form.descr ?? ''), network: String(form.network ?? '') }),
    onSaved: changed,
  })

  return {
    list,
    editor,
    apply,
    selection,
    family,
    familyCounts,
    filtered,
    filtersActive,
    ecmpEnabled,
    sharedNetworks,
    toggle,
    removeMany,
    removal,
  }
})
