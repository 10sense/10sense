import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import {
  PppLinkSchema,
  PppModemSchema,
  PppRowsSchema,
  PppSaveSchema,
} from '@shared/zod/interfaces/ppp.dto'
import { getJson, postJson } from '@/lib/api'
import type { ModelValue, ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, editorSlice, listSlice, type ModelDetail } from '@/store/slices'
import { linkApplies, linkDefaults, linkModel, modemModel, portFields } from '../models'

export interface Ppp {
  /** The device, e.g. pppoe0. */
  id: string
  type: string
  links: string
  description: string
  /** The interface on the link, e.g. wan; null when none is. */
  assigned: string | null
}

type Fields = ReturnType<typeof schemaFields>
const linkFields = schemaFields(linkModel)
const modemFields = schemaFields(modemModel)

const errors = {
  load: msg('interfaces.ppp.errors.load_one'),
  save: msg('interfaces.ppp.errors.save'),
  rejected: msg('interfaces.ppp.errors.rejected'),
}
const notify = {
  created: 'interfaces.ppp.notify.created',
  saved: 'interfaces.ppp.notify.saved',
} as const

/**
 * The point-to-point links (the plugin's `ppps`: the legacy interfaces_ppps.php):
 * one list, and an editor for each form, `linkEditor` for PPPoE, PPTP and L2TP
 * and `modemEditor` for a modem. A record's `ports` option is what it can be on.
 * Saving and removing take effect at once, as on that page: saving a link that
 * an interface is on reconfigures that interface. There is no apply.
 */
export const usePppStore = defineStore('interfaces/ppp', () => {
  const list = listSlice<Ppp>({
    loadFailed: msg('interfaces.ppp.errors.load'),
    async fetch() {
      return PppRowsSchema.parse(await getJson('/tensense/ppps/search')).rows
    },
  })

  const linkEditor = editorSlice<ModelValues, ModelDetail>({
    errors,
    notify,
    prefix: 'ppp',
    async read(id) {
      const answer = PppLinkSchema.parse(
        await (id ? getJson('/tensense/ppps/get/{id}', { id }) : getJson('/tensense/ppps/get'))
      )
      const form = { ...formOf(linkFields, answer.ppp), ...(!id && linkDefaults) }
      return { id: id ?? null, form, options: { ports: answer.ports } }
    },
    write: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/add', { ppp: wireLink(form) })
        : postJson('/tensense/ppps/set/{id}', { ppp: wireLink(form) }, { id }),
    // What the plugin would refuse, as the user types: the same checks as a save, without saving.
    verify: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/validate', { ppp: wireLink(form) })
        : postJson('/tensense/ppps/validate/{id}', { ppp: wireLink(form) }, { id }),
    describe: (form, detail) => detail.id ?? String(form.descr || form.type || ''),
    onSaved: () => list.load(),
  })

  const modemEditor = editorSlice<ModelValues, ModelDetail>({
    errors,
    notify,
    prefix: 'modem',
    async read(id) {
      const answer = PppModemSchema.parse(
        await (id
          ? getJson('/tensense/ppps/get_modem/{id}', { id })
          : getJson('/tensense/ppps/get_modem'))
      )
      return {
        id: id ?? null,
        form: formOf(modemFields, answer.modem),
        options: { port: answer.ports },
      }
    },
    write: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/add_modem', { modem: wireModem(form) })
        : postJson('/tensense/ppps/set_modem/{id}', { modem: wireModem(form) }, { id }),
    verify: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ppps/validate_modem', { modem: wireModem(form) })
        : postJson('/tensense/ppps/validate_modem/{id}', { modem: wireModem(form) }, { id }),
    describe: (form, detail) => detail.id ?? String(form.descr || form.phone || ''),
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

  return { list, linkEditor, modemEditor, removal }
})

/** A form as the plugin gives it, a check box "0"/"1"; blank for a new one. */
function formOf(
  fields: Fields,
  record: Record<string, string | string[]> | undefined
): ModelValues {
  const form: ModelValues = {}
  for (const { key, kind } of fields) {
    const value = record?.[key]
    const multiple = kind === 'multi' || kind === 'tags'
    if (kind === 'check') form[key] = value === '1'
    else if (multiple) form[key] = value === undefined ? [] : [value].flat()
    else form[key] = value === undefined ? '' : `${[value].flat()[0] ?? ''}`
  }
  return form
}

/** What a save sends: the writable fields, a check box as "0"/"1". */
function wireOf(fields: Fields, form: ModelValues, skip: (key: string) => boolean = () => false) {
  const body: Record<string, ModelValue> = {}
  for (const { key, readonly } of fields) {
    if (readonly || skip(key)) continue
    const value = form[key]
    body[key] = typeof value === 'boolean' ? (value ? '1' : '0') : (value ?? '')
  }
  return body
}

/** A link's form: the fields of its type, and a value of each port for each port, in their order. */
export function wireLink(form: ModelValues): Record<string, ModelValue> {
  const type = String(form.type ?? '')
  const body = wireOf(
    linkFields,
    form,
    (key) => !(linkApplies[key as keyof typeof linkApplies]?.(type) ?? true)
  )
  const ports = [form.ports ?? []].flat()
  for (const field of portFields) {
    const values = [form[field] ?? []].flat().map(String)
    body[field] = ports.map((_, i) => values[i] ?? '')
  }
  return body
}

/** A modem's form: every field is its own. */
export function wireModem(form: ModelValues): Record<string, ModelValue> {
  return wireOf(modemFields, form)
}
