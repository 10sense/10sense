import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import {
  actionSlice,
  applySlice,
  dataSlice,
  listSlice,
  modelCheck,
  modelEditorSlice,
} from '@/store/slices'
import { useInterfacesStore } from '@/store/interfacesStore'
import { InterfacesNetworkInterfaceInterfaceItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { PendingSchema } from '@shared/zod/interfaces/assignment.dto'
import { nodeOf, readModel, type ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { assignmentModel } from '../models'
import { useInterfacesOverviewStore } from './overview'

export interface UnassignedDevice {
  /** The device, e.g. `vtnet2`. */
  device: string
  /** What the firewall says about it, e.g. its MAC address or the tunnel's name. */
  details: string
}

/** "wg0 (WireGuard - test)" → "WireGuard - test", as the device option names it. */
function detailsOf(device: string, label: string): string {
  const rest = label.startsWith(device) ? label.slice(device.length).trim() : label
  return rest.replace(/^\((.*)\)$/, '$1').trim()
}

/**
 * Interface assignments (OPNsense\Interfaces\Api\AssignmentController): an
 * assignment ties a device to an interface and holds the interface's
 * configuration. Saving keeps a change pending until `reconfigure` applies it.
 */
export const useInterfacesAssignmentStore = defineStore('interfaces/assignment', () => {
  const overview = useInterfacesOverviewStore()

  const apply = applySlice({
    applied: 'interfaces.assignment.applied',
    id: 'apply:interfaces',
    run: () =>
      postJson('/interfaces/assignment/reconfigure', {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      }),
    afterApply: async () => {
      await Promise.all([overview.list.load(), devices.load()])
      // Other pages name the interfaces from this store.
      void useInterfacesStore().list.load()
    },
  })

  /** Changes saved before, here or elsewhere, that wait to be applied. */
  const pending = dataSlice<boolean>({
    loadFailed: msg('interfaces.assignment.errors.pending'),
    async fetch() {
      // While they are applied, the firewall still has them as pending.
      const applying = apply.applying
      const { status } = PendingSchema.parse(await getJson('/interfaces/assignment/pending'))
      const waiting = status === 'pending'
      if (waiting && !applying && !apply.applying) apply.mark()
      return waiting
    },
  })

  /** Every device an assignment can take, as the device field of a new one offers them. */
  const devices = listSlice<UnassignedDevice>({
    loadFailed: msg('interfaces.unassigned.errors.load'),
    async fetch() {
      const blank = await getJson('/interfaces/assignment/get_item')
      const { options } = readModel(nodeOf(blank, 'interface'), [{ key: 'if', kind: 'select' }])
      return (options.if ?? [])
        .filter(({ value }) => value !== '')
        .map(({ value, label }) => ({ device: value, details: detailsOf(value, label) }))
    },
  })

  /**
   * The devices that can be assigned and are not, by the interfaces of the
   * overview (one assignment list for both). Devices the firewall cannot
   * assign (e.g. `pflog0`) are not among them.
   */
  const unassigned = computed(() => {
    const assigned = new Set(overview.list.rows.map((row) => row.device))
    return devices.rows.filter(({ device }) => !assigned.has(device))
  })

  /** The device a new assignment starts with: the unassigned row it was opened from. */
  const device = ref('')

  /** An assignment by its description, else its device. */
  const assignmentName = (form: ModelValues) => String(form.descr || form.if || '')

  const editor = modelEditorSlice({
    fields: schemaFields(assignmentModel),
    rules: InterfacesNetworkInterfaceInterfaceItem,
    // Keyed by the interface's name (`lan`, `opt1`) rather than a uuid.
    verify: modelCheck({ module: 'interfaces', controller: 'assignment', path: 'interface' }),
    node: 'interface',
    get: (id) =>
      id
        ? getJson('/interfaces/assignment/get_item/{ifname}', { ifname: id })
        : getJson('/interfaces/assignment/get_item'),
    set: (id, body) =>
      id
        ? postJson('/interfaces/assignment/set_item/{ifname}', body, { ifname: id })
        : postJson('/interfaces/assignment/add_item', body),
    seed: (form) => (device.value ? { ...form, if: device.value } : undefined),
    errors: {
      load: msg('interfaces.assignment.errors.load'),
      save: msg('interfaces.assignment.errors.save'),
      rejected: msg('interfaces.assignment.errors.rejected'),
    },
    apply,
    notify: {
      created: 'interfaces.assignment.notify.created',
      saved: 'interfaces.assignment.notify.saved',
    },
    describe: assignmentName,
    onSaved: () => overview.list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply,
    failed: (_, name) => msg('interfaces.assignment.errors.remove', { name }),
    done: (_, name) => msg('interfaces.assignment.notify.removed', { name }),
    async run(ifname) {
      const response = await postJson(
        '/interfaces/assignment/del_item/{ifnames}',
        {},
        { ifnames: ifname }
      )
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await overview.list.load()
    },
  })

  return { apply, pending, devices, unassigned, device, editor, removal, assignmentName }
})
