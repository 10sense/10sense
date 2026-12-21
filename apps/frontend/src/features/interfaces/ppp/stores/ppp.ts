import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import {
  PppPortsSchema,
  PppRowsSchema,
  PppSaveSchema,
  PppSchema,
  type PppPorts,
} from '@shared/zod/interfaces/ppp.dto'
import { getJson, postJson } from '@/lib/api'
import type { ModelValue, ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, editorSlice, listSlice, type ModelDetail } from '@/store/slices'
import { appliesTo, linkFields, pppDefaults, pppModel, type PppField } from '../models'

export interface Ppp {
  /** The device, e.g. pppoe0. */
  id: string
  type: string
  links: string
  description: string
  /** The interface on the link, e.g. wan; null when none is. */
  assigned: string | null
}

const fields = schemaFields(pppModel)

/**
 * The point-to-point links (the plugin's `ppps`: the legacy interfaces_ppps.php).
 * Saving and removing take effect at once, as on that page: saving a link that
 * an interface is on reconfigures that interface. There is no apply.
 */
export const usePppStore = defineStore('interfaces/ppp', () => {
  /** What a link can be on, as of the last record opened. */
  const ports = ref<PppPorts>({ serial: [], interface: [] })

  const list = listSlice<Ppp>({
    loadFailed: msg('interfaces.ppp.errors.load'),
    async fetch() {
      return PppRowsSchema.parse(await getJson('/tensense/ppps/search')).rows
    },
  })

  const editor = editorSlice<ModelValues, ModelDetail>({
    errors: {
      load: msg('interfaces.ppp.errors.load_one'),
      save: msg('interfaces.ppp.errors.save'),
      rejected: msg('interfaces.ppp.errors.rejected'),
    },
    notify: { created: 'interfaces.ppp.notify.created', saved: 'interfaces.ppp.notify.saved' },
    prefix: 'ppp',
    async read(id) {
      const [offered, record] = await Promise.all([
        getJson('/tensense/ppps/ports').then((raw) => PppPortsSchema.parse(raw)),
        id
          ? getJson('/tensense/ppps/get/{id}', { id }).then((raw) => PppSchema.parse(raw))
          : undefined,
      ])
      ports.value = offered

      const form = blank()
      for (const { key, kind } of fields) {
        const value = record?.ppp[key]
        if (value === undefined) continue
        form[key] =
          kind === 'check'
            ? value === '1'
            : kind === 'text' || kind === 'select'
              ? `${value}`
              : [value].flat()
      }
      // The ports offered depend on the type: `PppDetail` narrows them.
      return { id: id ?? null, form, options: {} }
    },
    write: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/add', { ppp: wireForm(form) })
        : postJson('/tensense/ppps/set/{id}', { ppp: wireForm(form) }, { id }),
    // What the plugin would refuse, as the user types: the same checks as a save, without saving.
    verify: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/validate', { ppp: wireForm(form) })
        : postJson('/tensense/ppps/validate/{id}', { ppp: wireForm(form) }, { id }),
    describe: (form, detail) => detail.id ?? String(form.descr || form.type || ''),
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string]>({
    failed: (id) => msg('interfaces.ppp.errors.remove', { name: id }),
    done: (id) => msg('interfaces.ppp.notify.removed', { name: id }),
    async run(id) {
      const answer = PppSaveSchema.parse(await postJson('/tensense/ppps/del/{id}', {}, { id }))
      // In use: the firewall says by which interface.
      if (answer.result !== 'deleted') return (answer.messages ?? []).map(text)
      await list.load()
    },
  })

  return { ports, list, editor, removal }
})

/** The values of a new link. */
function blank(): ModelValues {
  const form: ModelValues = {}
  for (const { key, kind } of fields) {
    form[key] = kind === 'check' ? false : kind === 'multi' || kind === 'tags' ? [] : ''
  }
  return { ...form, ...pppDefaults }
}

/**
 * What a save sends: the fields of the form's type, a check box as "0"/"1",
 * and a value of each link for each port.
 */
export function wireForm(form: ModelValues): Record<string, ModelValue> {
  const type = String(form.type ?? '')
  const ports = [form.ports ?? []].flat()
  const body: Record<string, ModelValue> = {}
  for (const { key, readonly } of fields) {
    if (readonly || !appliesTo[key as PppField](type)) continue
    const value = form[key]
    if ((linkFields as readonly string[]).includes(key)) {
      const values = [value ?? []].flat().map(String)
      body[key] = ports.map((_, i) => values[i] ?? '')
    } else {
      body[key] = typeof value === 'boolean' ? (value ? '1' : '0') : (value ?? '')
    }
  }
  return body
}
