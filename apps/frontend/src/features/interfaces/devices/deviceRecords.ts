import type { ParseKeys } from 'i18next'
import {
  getJson,
  type GetPath,
  type PathParams,
  postJson,
  type PostPath,
  postSearch,
  RECONFIGURE_TIMEOUT,
} from '@/lib/api'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields, type ModelSchema } from '@/lib/modelSchema'
import { actionSlice, applySlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'

/** The first of the values that has text, e.g. a description, else a device name. */
export const firstOf = (...values: unknown[]): string =>
  values.map((value) => [value].flat().join(', ')).find((text) => text !== '') ?? ''

/**
 * The endpoints of a device type's settings controller (e.g. OPNsense\
 * Interfaces\Api\VlanSettingsController): its search, a record by uuid and a
 * new one, set, add, delete, and the reconfigure that applies them.
 */
export interface DeviceEndpoints {
  search: PostPath
  get: GetPath
  getOne: GetPath
  set: PostPath
  add: PostPath
  del: PostPath
  reconfigure: PostPath
}

/** The firewall's check of a record's `set` / `add` body (`modelCheck`). */
export type RecordCheck = (id: string | null, body: Record<string, unknown>) => Promise<unknown>

/**
 * A check that leaves out the messages of `keys` while the body has no value
 * for them: the device name the controller's add (or, for a VLAN, its set)
 * fills in then, outside the model, which a check that saves nothing does not.
 */
export function namedOnSave(check: RecordCheck, keys: readonly string[]): RecordCheck {
  return async (id, body) => {
    const answer = SaveResultSchema.parse(await check(id, body))
    const [node, values] = Object.entries(body)[0] ?? []
    if (!answer.validations || !node) return answer
    const record = (values ?? {}) as Record<string, unknown>
    const validations = { ...answer.validations }
    for (const key of keys) {
      if (!record[key]) delete validations[`${node}.${key}`]
    }
    return { ...answer, validations }
  }
}

export interface DeviceRecordsOptions<Row> {
  endpoints: DeviceEndpoints
  /** The record's node in `get` and `set` bodies, e.g. `vlan`. */
  node: string
  /** The record as the model stores it, in the order of its dialog. */
  model: ModelSchema
  /**
   * The firewall's check of the record: by default `modelCheck` of
   * `interfaces/<controller>/<path>`, e.g. `vlan_settings` and `vlan`.
   */
  check: { controller: string; path: string; named?: readonly string[] } | RecordCheck
  /** Checks of the form's own, for what the firewall accepts but cannot work. */
  validator?: FormValidator<ModelValues>
  /** Fields that only a new record can set: a change leaves them out, so they stay as stored. */
  fixed?: readonly string[]
  /** The rows of the raw search answer. */
  rows(answer: unknown): Row[]
  /** The record's name in the messages, from its values. */
  describe(form: ModelValues): string
  /** The type's texts, all literal catalog keys. */
  messages: {
    loadFailed: Message
    load: Message
    save: Message
    rejected: Message
    remove: (name: string) => Message
    removed: (name: string) => Message
    created: ParseKeys
    saved: ParseKeys
    applied: ParseKeys
  }
  /** The type's source: `apply:<applyId>`. */
  applyId: string
}

/**
 * The slices of one device type: its list, the drawer's editor, removal, and
 * the apply that reconfigures the type's devices. Every change stays pending
 * until applied, as upstream's Apply button under each grid.
 */
export function deviceRecords<Row>(options: DeviceRecordsOptions<Row>) {
  const { endpoints: api, messages } = options

  const apply = applySlice({
    applied: messages.applied,
    id: `apply:${options.applyId}`,
    run: () => postJson(api.reconfigure, {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  const list = listSlice<Row>({
    loadFailed: messages.loadFailed,
    fetch: async () => options.rows(await postSearch(api.search)),
  })

  const { check } = options
  const verify =
    typeof check === 'function'
      ? check
      : namedOnSave(
          modelCheck({ module: 'interfaces', controller: check.controller, path: check.path }),
          check.named ?? []
        )

  /** The body of a record's `set`, without the fields that are fixed. */
  function changes(body: Record<string, unknown>) {
    const record = { ...(body[options.node] as Record<string, unknown>) }
    for (const key of options.fixed ?? []) delete record[key]
    return { [options.node]: record }
  }

  const editor = modelEditorSlice({
    fields: schemaFields(options.model),
    validator: options.validator,
    verify: (id, body) => verify(id, id ? changes(body) : body),
    node: options.node,
    get: (id) => (id ? getJson(api.getOne, { uuid: id }) : getJson(api.get)),
    set: (id, body) =>
      id ? postJson(api.set, changes(body), { uuid: id }) : postJson(api.add, body),
    errors: { load: messages.load, save: messages.save, rejected: messages.rejected },
    apply,
    notify: { created: messages.created, saved: messages.saved },
    describe: options.describe,
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply,
    failed: (_, name) => messages.remove(name),
    done: (_, name) => messages.removed(name),
    async run(uuid) {
      // Controllers name the parameter `uuids` or `uuid` (the neighbors', and on
      // 26.7.11 loopback, tap and vxlan); the value goes in the URL either way.
      const params: PathParams = api.del.includes('{uuids}') ? { uuids: uuid } : { uuid }
      const response = await postJson(api.del, {}, params)
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, editor, removal, apply }
}
