import { defineStore } from 'pinia'
import { computed } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/modelSchema'
import { msg, text, type Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  GatewayActionResultSchema,
  GatewaySearchSchema,
  type GatewaySearchRow,
} from '@shared/zod/routing/gateway.dto'
import {
  actionSlice,
  listSlice,
  modelCheck,
  modelEditorSlice,
  notifyBatch,
  selectionSlice,
  type Batch,
} from '@/store/slices'
import { gatewaySeverity, type Severity } from '../gatewayStatus'
import { gatewayModel } from '../models'
import { useGatewayApplyStore } from './gatewayApply'

// Gateways (OPNsense\Routing\Api\SettingsController).
//
// Upstream notes:
// - Dynamic and virtual gateways (e.g. WAN_DHCP, Null4) have no UUID: their
//   id is their name. get_gateway reads them by name; set_gateway saves them
//   under a new UUID, so the firewall checks them as a new gateway. They
//   cannot be toggled or removed.
// - toggleGatewayAction inverts its `result` text ("Enabled" after a
//   disable), so `changed` is read instead.

export interface GatewayRow {
  /** UUID, or the name for dynamic/virtual gateways that have none. */
  id: string
  name: string
  interfaceName: string
  address: string | null
  protocol: 'IPv4' | 'IPv6' | ''
  description: string
  monitor: string | null
  /** Currently the active default gateway. */
  active: boolean
  /** The "Upstream Gateway" setting. */
  upstream: boolean
  disabled: boolean
  virtual: boolean
  priority: string
  /** Monitoring measurements, null when there are none. */
  rtt: string | null
  rttd: string | null
  loss: string | null
  status: Message
  severity: Severity
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Whether a gateway id is a UUID: one of a dynamic or virtual gateway is its name. */
export const isStored = (id: string) => UUID.test(id)

/** "~" is the API's "no measurement". */
const measured = (value: string) => (value === '~' ? null : value)

function toRow(row: GatewaySearchRow): GatewayRow {
  return {
    id: row.uuid,
    name: row.name,
    interfaceName: row.interface_descr,
    address: row.gateway || null,
    protocol: row.ipprotocol === 'inet6' ? 'IPv6' : row.ipprotocol === 'inet' ? 'IPv4' : '',
    description: row.descr ?? '',
    monitor: row.monitor || null,
    active: row.defaultgw,
    upstream: row.upstream ?? false,
    disabled: row.disabled ?? false,
    virtual: row.virtual ?? false,
    priority: String(row.priority ?? ''),
    rtt: measured(row.delay),
    rttd: measured(row.stddev),
    loss: measured(row.loss),
    // The API reports a disabled gateway as "Pending".
    status: row.disabled ? msg('routing.gateways.status.disabled') : text(row.status),
    severity: gatewaySeverity(row.label_class),
  }
}

const check = modelCheck({ module: 'routing', controller: 'settings', path: 'gateway_item' })

export const useGatewaysStore = defineStore('routing/gateways', () => {
  // Marked after a saved change that still needs to be applied.
  const { apply } = useGatewayApplyStore()

  const list = listSlice<GatewayRow>({
    loadFailed: msg('routing.gateways.errors.load'),
    async fetch() {
      const { rows } = GatewaySearchSchema.parse(await getJson('/routing/settings/search_gateway'))
      return rows.map(toRow)
    },
  })

  async function changed() {
    apply.mark()
    await list.load()
  }

  // Dynamic and virtual gateways can't be toggled or removed: they are never selectable.
  const selectable = computed(() => list.rows.filter((gw) => !gw.virtual))
  const selection = selectionSlice(selectable, (gw: GatewayRow) => gw.id)

  /**
   * One request per gateway (upstream's grid does the same). Successes are
   * notified, those already in the requested state apart; the list reloads
   * either way. Returns `[]` when the firewall refused one, so the action's
   * own sentence says it; a failed request (e.g. "in use") throws.
   */
  async function eachGateway(
    ids: string[],
    verb: Batch['verb'],
    request: (id: string) => Promise<unknown>,
    /** Whether the response means success, and whether it changed the config. */
    outcome: (result: { result: string; changed?: boolean }) => { ok: boolean; changed: boolean }
  ) {
    // Named before the reload, which drops removed gateways from the list.
    const names = new Map(list.rows.map((gw) => [gw.id, gw.name]))
    const changedNames: string[] = []
    const unchangedNames: string[] = []
    let failed = 0
    let thrown: unknown
    for (const id of ids) {
      try {
        const { ok, changed } = outcome(GatewayActionResultSchema.parse(await request(id)))
        if (!ok) failed++
        else (changed ? changedNames : unchangedNames).push(names.get(id) ?? id)
      } catch (error) {
        thrown ??= error
        failed++
      }
    }
    if (changedNames.length > 0) apply.mark()
    await list.load()
    notifyBatch({
      keys: 'routing.gateways.batch',
      verb,
      changed: changedNames,
      unchanged: unchangedNames,
      failed,
    })
    if (thrown) throw thrown
    if (failed > 0) return []
  }

  /** Enables or disables gateways, from manage mode. */
  const toggle = actionSlice<[ids: string[], enabled: boolean]>({
    failed: (_, enabled) =>
      msg(enabled ? 'routing.gateways.errors.enable' : 'routing.gateways.errors.disable'),
    run: (ids, enabled) =>
      eachGateway(
        ids,
        enabled ? 'enabled' : 'disabled',
        (uuid) =>
          postJson(
            '/routing/settings/toggle_gateway/{uuid}/{enabled}',
            {},
            { uuid, enabled: enabled ? '1' : '0' }
          ),
        // `changed` is absent when the gateway was not found.
        ({ changed }) => ({ ok: changed !== undefined, changed: changed === true })
      ),
  })

  /** Removes gateways, from manage mode. */
  const removeMany = actionSlice<[ids: string[]]>({
    failed: (ids) =>
      msg(
        ids.length === 1 ? 'routing.gateways.errors.remove_one' : 'routing.gateways.errors.remove'
      ),
    run: (ids) =>
      eachGateway(
        ids,
        'removed',
        (uuid) => postJson('/routing/settings/del_gateway/{uuid}', {}, { uuid }),
        ({ result }) => ({ ok: result === 'deleted', changed: result === 'deleted' })
      ),
  })

  /** Removes the gateway of the drawer; the firewall refuses one in use, and says where. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: msg('routing.gateways.errors.remove_one'),
    done: (_, name) => msg('routing.gateways.batch.removed', { count: 1, name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/routing/settings/del_gateway/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(gatewayModel),
    // A dynamic or virtual gateway is saved as a new one.
    verify: (id, body) => check(id && isStored(id) ? id : null, body),
    node: 'gateway_item',
    get: (id) =>
      id
        ? getJson('/routing/settings/get_gateway/{uuid}', { uuid: id })
        : getJson('/routing/settings/get_gateway'),
    // A dynamic or virtual gateway (no UUID) is saved under a new UUID, which
    // the API generates (setGatewayAction).
    set: (id, body) =>
      id
        ? postJson('/routing/settings/set_gateway/{uuid}', body, { uuid: id })
        : postJson('/routing/settings/add_gateway', body),
    errors: {
      load: msg('routing.gateways.errors.load_one'),
      save: msg('routing.gateways.errors.save'),
      rejected: msg('routing.gateways.errors.rejected'),
    },
    notify: { created: 'routing.gateways.notify.created', saved: 'routing.gateways.notify.saved' },
    describe: (form) => String(form.name ?? ''),
    onSaved: changed,
  })

  return { list, editor, selection, selectable, toggle, removeMany, removal }
})
