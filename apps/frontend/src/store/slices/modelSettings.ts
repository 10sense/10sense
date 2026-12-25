import type { ModelRules } from '@shared/api/modelRules'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'
import { nodeOf, readModel, writeModel } from '@/lib/model/wire'
import type { ModelField, ModelOptions, ModelValues } from '@/lib/model/wire'
import {
  saveOutcome,
  settingsFormSlice,
  type SettingsFormOptions,
  type SettingsFormSlice,
} from './settingsForm'

type Shared = Pick<
  SettingsFormOptions<ModelValues, ModelOptions>,
  'errors' | 'saved' | 'id' | 'apply' | 'reconfigure'
>

export interface ModelSettingsOptions extends Shared {
  /** The settings the form shows, by their path under `node`. */
  fields: readonly ModelField[]
  /** The model's node in the responses and the request, e.g. `monit`. */
  node: string
  /** Requests the settings and returns the raw response, or what `node` holds. */
  get(): Promise<unknown>
  /** Posts `{ [node]: … }` and returns the raw `{ result, validations }`. */
  set(body: Record<string, unknown>): Promise<unknown>
  /** Posts the body `set` would to a request that checks it and saves nothing. */
  verify?(body: Record<string, unknown>): Promise<unknown>
  /**
   * What the firewall validates in the settings (`@shared/api/generated/rules/<module>`):
   * checked as the user types. A failure holds the save only without `verify`
   * (see `FormValidator.advisory`).
   */
  rules?: ModelRules
  /** The form's own checks, instead of those of `rules`. */
  validator?: FormValidator<ModelValues>
}

/**
 * A `settingsFormSlice` for settings of model fields: the settings
 * counterpart of `modelEditorSlice`. It reads the node into the form's values
 * and options, and writes them back as the firewall takes them.
 */
export function modelSettingsSlice(
  options: ModelSettingsOptions
): SettingsFormSlice<ModelValues, ModelOptions> {
  const { fields, node, verify } = options
  const body = (values: ModelValues) => ({ [node]: writeModel(values, fields) })
  return settingsFormSlice<ModelValues, ModelOptions>({
    errors: options.errors,
    saved: options.saved,
    id: options.id,
    apply: options.apply,
    reconfigure: options.reconfigure,
    async read() {
      const { values, options: choices } = readModel(nodeOf(await options.get(), node), fields)
      return { form: values, options: choices }
    },
    write: async (values) => saveOutcome(await options.set(body(values)), node),
    verify: verify ? (values) => verify(body(values)) : undefined,
    prefix: node,
    validator:
      options.validator ?? (options.rules ? modelValidator(fields, options.rules) : undefined),
  })
}
