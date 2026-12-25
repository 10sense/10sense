import { reactive } from 'vue'
import type { z } from 'zod'
import { getJson, postJson, type GetPath, type PostPath } from '@/lib/api'
import { rejection, type SaveResult } from '@shared/zod/common.dto'
import type { ModelRules } from '@shared/api/modelRules'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import {
  nodeOf,
  readModel,
  writeModel,
  type ModelField,
  type ModelOptions,
  type ModelValues,
} from '@/lib/model/wire'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'

/**
 * A diagnostic tool on an in-memory model (trace route, port probe, DNS
 * lookup): `get` reads the form defaults and options, `set` validates the
 * form, runs the tool and answers with its output. The form holds the model's
 * fields by path (`settings.hostname`).
 */
export interface ToolRunSlice<Result> {
  defaults: ModelValues | null
  options: ModelOptions
  loadError: Message[] | null
  /** The firewall's messages by field. */
  validations: Record<string, string>
  error: Message[] | null
  running: boolean
  result: Result | null
  /** The form `result` was produced from; forms seed from it before the defaults. */
  lastForm: ModelValues | null
  /** The form's own checks, from the model's rules. */
  validator: FormValidator<ModelValues>
  open(): Promise<void>
  run(form: ModelValues): Promise<void>
}

export interface ToolRunSpec<Result, Response> {
  api: { get: GetPath; set: PostPath }
  /** The model's node in `get` and `set`, e.g. `traceroute`. */
  model: string
  fields: readonly ModelField[]
  /** The rules generated from the model. */
  rules: ModelRules
  /** The form to start from, when it differs from what `get` returns. */
  defaults?: (values: ModelValues) => ModelValues
  /** The `set` response. */
  resultSchema: z.ZodType<SaveResult & { response?: Response | null }>
  /** The result to show, or null when the response holds nothing usable. */
  result(response: Response): Result | null
  /** Request timeout; longer than the tool's own limit. */
  timeout: number
  messages: { load: Message; rejected: Message; run: Message; empty: Message }
}

export function toolRunSlice<Result, Response>(
  spec: ToolRunSpec<Result, Response>
): ToolRunSlice<Result> {
  // Only the latest call may write state.
  let latestOpen = 0

  // Typed up front: `reactive` would unwrap the generic result into a type
  // TypeScript can't map back.
  const state = reactive<ToolRunSlice<Result>>({
    defaults: null,
    options: {},
    loadError: null,
    validations: {},
    error: null,
    running: false,
    result: null,
    lastForm: null,
    validator: modelValidator(spec.fields, spec.rules),

    async open() {
      const call = ++latestOpen
      state.loadError = null
      state.error = null
      state.validations = {}
      try {
        const { values, options } = readModel(
          nodeOf(await getJson(spec.api.get), spec.model),
          spec.fields
        )
        if (call !== latestOpen) return
        state.options = options
        state.defaults = spec.defaults ? spec.defaults(values) : values
      } catch (error) {
        if (call === latestOpen) state.loadError = failure(error, spec.messages.load)
      }
    },

    async run(form: ModelValues) {
      if (state.running) return
      state.running = true
      state.result = null
      state.lastForm = null
      state.error = null
      state.validations = {}
      try {
        const response = spec.resultSchema.parse(
          await postJson(spec.api.set, { [spec.model]: writeModel(form, spec.fields) }, undefined, {
            timeout: spec.timeout,
          })
        )
        const result =
          response.result === 'ok' && response.response ? spec.result(response.response) : null
        if (response.result !== 'ok') {
          const rejected = rejection(response, spec.model, [spec.messages.rejected])
          state.validations = rejected.validations
          state.error = rejected.error
        } else if (result === null) {
          state.error = [spec.messages.empty]
        } else {
          state.result = result
          state.lastForm = { ...form }
        }
      } catch (error) {
        state.error = failure(error, spec.messages.run)
      } finally {
        state.running = false
      }
    },
  }) as ToolRunSlice<Result>
  return state
}
