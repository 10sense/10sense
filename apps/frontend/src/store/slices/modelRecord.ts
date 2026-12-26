import type { ParseKeys } from 'i18next'
import type { Message } from '@shared/i18n/message'
import {
  nodeOf,
  readModel,
  writeModel,
  type ModelField,
  type ModelOptions,
  type ModelValue,
  type ModelValues,
} from '@/lib/model/wire'
import type { ModelRules } from '@shared/api/modelRules'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'
import { postJson } from '@/lib/api'
import type { ApplySlice } from './apply'
import { editorSlice, type EditorSlice } from './editor'

/** A record of an upstream ArrayField, read and written field by field (see `lib/model/wire`). */
export interface ModelDetail {
  /** null for a new one. */
  id: string | null
  form: ModelValues
  options: ModelOptions
  /**
   * A new record that opens with values of where it was asked for (a lease, a
   * device): it can be saved as it opens, although nothing in it was edited.
   */
  seeded?: boolean
}

export interface ModelEditorOptions {
  /** The record's fields, in the order of the drawer. */
  fields: readonly ModelField[]
  /** The record's node in `get` and `set` bodies, e.g. `host`; also the validations' prefix. */
  node: string
  /** Returns the raw `get_*` response; without `id`, that of a new record. */
  get(id?: string): Promise<unknown>
  /**
   * Posts `{ [node]: body }` to `set_*` (with `id`) or `add_*`; `form` is what was edited,
   * `saved` what the record was as loaded or last saved (none for a new one),
   * `choices` the options the firewall gave the record.
   */
  set(
    id: string | null,
    body: Record<string, unknown>,
    form: ModelValues,
    saved?: ModelValues,
    choices?: ModelOptions
  ): Promise<unknown>
  /**
   * Posts the body `set` would to the firewall's check without saving (see
   * `EditorSlice.verify`); `saved` as for `set`.
   */
  verify?(id: string | null, body: Record<string, unknown>, saved?: ModelValues): Promise<unknown>
  errors: { load: Message; save: Message; rejected: Message }
  notify: { created: ParseKeys; saved: ParseKeys }
  /** The source that a save leaves to apply (see `EditorOptions.apply`). */
  apply?: ApplySlice
  /** The record's name in the notifications. */
  describe(form: ModelValues): string
  /**
   * What the firewall validates in the record (`@shared/api/generated/rules/<module>`):
   * checked as the user types. A failure holds the save only without `verify`
   * (see `FormValidator.advisory`).
   */
  rules?: ModelRules
  /** The form's own checks, instead of those of `rules`. */
  validator?: FormValidator<ModelValues>
  /** The values of a new record, from those `get` gives it and the options it offers: its defaults. */
  initial?(form: ModelValues, options: ModelOptions): ModelValues
  /**
   * A new record with the values of where it was asked for (a lease, a device),
   * or undefined when it was asked for nowhere in particular. With them it can be
   * saved as it opens (`ModelDetail.seeded`). `form` is what `initial` returned.
   */
  seed?(form: ModelValues, options: ModelOptions): ModelValues | undefined
  /** After an accepted save, e.g. reload the list and mark pending. */
  onSaved(): Promise<void>
}

/** Where the records of a core model controller live, for `modelCheck`. */
export interface ModelTarget {
  /** The route's module and controller, e.g. `unbound` and `settings`. */
  module: string
  controller: string
  /** The model path of the records, e.g. `acls.acl`. */
  path: string
}

/**
 * The `verify` of a record of `target`: the plugin's `model/validate`, which
 * checks the body as the controller's set_* (with `id`) or add_* would and
 * saves nothing.
 */
export const modelCheck =
  (target: ModelTarget) => (id: string | null, body: Record<string, unknown>) =>
    id
      ? postJson('/tensense/model/validate/{module}/{controller}/{path}/{uuid}', body, {
          ...target,
          uuid: id,
        })
      : postJson('/tensense/model/validate/{module}/{controller}/{path}', body, { ...target })

/**
 * A `seed` that lays `values()`, e.g. a prefill, over the new record. Without
 * any (none, or an empty object) the record is not seeded.
 */
export const seedWith =
  <Values extends { [Key in keyof Values]?: ModelValue }>(
    values: () => Values | null | undefined
  ) =>
  (form: ModelValues): ModelValues | undefined => {
    const given = values()
    return given && Object.keys(given).length > 0 ? { ...form, ...given } : undefined
  }

/** An `editorSlice` for a record of model fields. */
export function modelEditorSlice(
  options: ModelEditorOptions
): EditorSlice<ModelValues, ModelDetail> {
  const { fields, node } = options
  return editorSlice<ModelValues, ModelDetail>({
    errors: options.errors,
    notify: options.notify,
    apply: options.apply,
    prefix: node,
    readonly: fields.filter((field) => field.readonly).map((field) => field.key),
    async read(id) {
      const { values, options: choices } = readModel(nodeOf(await options.get(id), node), fields)
      if (id !== undefined) return { id, form: values, options: choices }
      const form = options.initial ? options.initial(values, choices) : values
      const seed = options.seed?.(form, choices)
      const seeded = seed !== undefined
      return { id: null, form: seed ?? form, options: choices, ...(seeded && { seeded }) }
    },
    validator:
      options.validator ?? (options.rules ? modelValidator(fields, options.rules) : undefined),
    write: ({ id, form: saved, options: choices }, form) =>
      options.set(
        id,
        { [node]: writeModel(form, fields) },
        form,
        id === null ? undefined : saved,
        choices
      ),
    verify: options.verify
      ? ({ id, form: saved }, form) =>
          options.verify!(id, { [node]: writeModel(form, fields) }, id === null ? undefined : saved)
      : undefined,
    describe: (form) => options.describe(form),
    onSaved: () => options.onSaved(),
  })
}
