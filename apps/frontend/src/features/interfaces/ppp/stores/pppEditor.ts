import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import { getJson, postJson } from '@/lib/api'
import type { ModelValue, ModelValues } from '@/lib/model/wire'
import type { schemaFields } from '@/lib/model/schema'
import { editorSlice, type ModelDetail } from '@/store/slices'
import { usePppListStore } from './ppps'

type Fields = ReturnType<typeof schemaFields>

export interface PppEditorOptions {
  /** The record's key in the plugin's answers and requests, and the prefix of its fields' ids. */
  key: 'ppp' | 'modem'
  /** Of its endpoints: `get`, `add`, `set` and `validate` for a link, `get_modem` and so on for a modem. */
  suffix: '' | '_modem'
  /** The record and the ports that a `get` answer holds. */
  parse(answer: unknown): { record?: Record<string, string | string[]>; ports: Option[] }
  fields: Fields
  /** The option that the ports go in: `ports` for a link, `port` for a modem. */
  option: string
  /** A new record's values, besides the blanks. */
  defaults?: ModelValues
  /** What a save sends. */
  wire(form: ModelValues): Record<string, ModelValue>
  /** The field that names a new record, after its description. */
  name: string
}

/**
 * The editor of one kind of point-to-point link, on its own endpoints of the
 * plugin's `ppps`. A record's `option` is the ports it can be on. Saving takes
 * effect at once and reloads the list (`usePppListStore`): saving a link that an
 * interface is on reconfigures that interface. There is no apply.
 */
export function pppEditor(options: PppEditorOptions) {
  const { key, suffix, wire } = options
  const paths = {
    get: `/tensense/ppps/get${suffix}`,
    getOne: `/tensense/ppps/get${suffix}/{id}`,
    add: `/tensense/ppps/add${suffix}`,
    set: `/tensense/ppps/set${suffix}/{id}`,
    validate: `/tensense/ppps/validate${suffix}`,
    validateOne: `/tensense/ppps/validate${suffix}/{id}`,
  } as const

  return editorSlice<ModelValues, ModelDetail>({
    errors: {
      load: msg('interfaces.ppp.errors.load_one'),
      save: msg('interfaces.ppp.errors.save'),
      rejected: msg('interfaces.ppp.errors.rejected'),
    },
    notify: {
      created: 'interfaces.ppp.notify.created',
      saved: 'interfaces.ppp.notify.saved',
    },
    prefix: key,
    async read(id) {
      const answer = options.parse(await (id ? getJson(paths.getOne, { id }) : getJson(paths.get)))
      const form = { ...formOf(options.fields, answer.record), ...(!id && options.defaults) }
      return { id: id ?? null, form, options: { [options.option]: answer.ports } }
    },
    write: ({ id }, form) =>
      id === null
        ? postJson(paths.add, { [key]: wire(form) })
        : postJson(paths.set, { [key]: wire(form) }, { id }),
    // What the plugin would refuse, as the user types: the same checks as a save, without saving.
    verify: ({ id }, form) =>
      id === null
        ? postJson(paths.validate, { [key]: wire(form) })
        : postJson(paths.validateOne, { [key]: wire(form) }, { id }),
    describe: (form, detail) => detail.id ?? String(form.descr || form[options.name] || ''),
    onSaved: () => usePppListStore().list.load(),
  })
}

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
export function wireOf(
  fields: Fields,
  form: ModelValues,
  skip: (key: string) => boolean = () => false
) {
  const body: Record<string, ModelValue> = {}
  for (const { key, readonly } of fields) {
    if (readonly || skip(key)) continue
    const value = form[key]
    body[key] = typeof value === 'boolean' ? (value ? '1' : '0') : (value ?? '')
  }
  return body
}
