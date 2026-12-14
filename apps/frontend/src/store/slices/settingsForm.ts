import { reactive } from 'vue'
import type { ParseKeys } from 'i18next'
import { fieldErrors, SaveResultSchema } from '@shared/zod/common.dto'
import { msg, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { applySlice } from './apply'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { FieldMessages } from './editor'
import { splitRejection } from './rejection'

export interface SettingsFormSlice<Form, Options = null> {
  /** The values being edited, for `v-model`. null until the first load. */
  form: Form | null
  /** What the form's controls offer, e.g. select options. Loaded with `form`. */
  options: Options | null
  loading: boolean
  loadError: Message[] | null
  /** Messages from the firewall or the form's own checks, by field of `form`. */
  validations: FieldMessages
  /** The values as loaded or last saved, to tell what the user changed. */
  saved: Form | null
  /** The form's own checks, for the form to run as the user types; null without. */
  validator: FormValidator<Form> | null
  /** True until the settings are saved and, where needed, applied. */
  saving: boolean
  /** Why the settings were not saved, beyond `validations`. */
  saveError: Message[] | null
  /** Saved on the firewall, but the reconfigure failed. */
  pending: boolean
  /** The reconfigure is running, as part of a save or as a retry. */
  applying: boolean
  applyError: Message[] | null
  /** Does nothing during a save, whose values it could miss. */
  load(): Promise<void>
  /**
   * Saves `form` and applies it. Returns true when the firewall saved it, also
   * when applying it failed (see `pending`). Does nothing while a save or a
   * retry runs.
   */
  save(): Promise<boolean>
  /** Retries the reconfigure alone. Does nothing during a save. */
  apply(): Promise<void>
  /** Clears `pending`: something else has applied what was saved. */
  settle(): void
}

/** What became of a write. */
export interface SaveOutcome {
  saved: boolean
  /** Messages by field. Those of fields that `form` lacks go to the general error. */
  validations?: Record<string, string>
  /** Messages that name no field. */
  messages?: string[]
}

export interface SettingsFormOptions<Form, Options = null> {
  /** Complete sentences for the failures, e.g. "Could not save the settings." */
  errors: {
    load: Message
    save: Message
    /** The firewall answered but did not save. Its messages follow. */
    rejected: Message
  }
  /** The notification after a complete save, and after a retried apply. */
  saved: ParseKeys
  /** Notification id, so each save replaces the toast of the one before. */
  id: string
  /**
   * Returns the settings, converted from wire values, or throws. `form` holds
   * the fields the page shows and no others: its keys decide which validations
   * belong to a field.
   */
  read(): Promise<{ form: Form; options: Options }>
  /**
   * Converts the form to wire values and posts it. `saveOutcome` reads the
   * usual response.
   */
  write(form: Form): Promise<SaveOutcome>
  /**
   * Posts the reconfigure and returns the raw response. Omit it where the
   * write applies itself.
   */
  reconfigure?(): Promise<unknown>
  /** Keeps `pending` in localStorage, as in `ApplyOptions`. */
  storageKey?: string
  /** Client-side validations. A non-empty result blocks the request. */
  check?(form: Form): FieldMessages
  /** Checks to run as the user types; also those before the request, without `check`. */
  validator?: FormValidator<Form>
}

/** Reads the usual `{ result, validations }`; `prefix` as in `fieldErrors`. */
export function saveOutcome(response: unknown, prefix: string): SaveOutcome {
  const result = SaveResultSchema.parse(response)
  return { saved: result.result === 'saved', validations: fieldErrors(result, prefix) }
}

/** A form of settings that has no id and is applied as it is saved. */
export function settingsFormSlice<Form extends object, Options = null>(
  options: SettingsFormOptions<Form, Options>
): SettingsFormSlice<Form, Options> {
  let latest = 0
  const { id, reconfigure, storageKey } = options
  const applier = reconfigure
    ? applySlice({ applied: options.saved, id, run: () => reconfigure(), storageKey })
    : null

  async function applySaved() {
    if (!applier) {
      bus.emit('notify', { severity: 'success', message: msg(options.saved), id })
      return
    }
    await applier.apply()
    // Only now: "saved but not applied" must not show while the save runs.
    if (applier.error) applier.mark()
  }

  const state = reactive({
    form: null as Form | null,
    options: null as Options | null,
    loading: false,
    loadError: null as Message[] | null,
    validations: {} as FieldMessages,
    saved: null as Form | null,
    validator: options.validator ?? null,
    saving: false,
    saveError: null as Message[] | null,
    get pending(): boolean {
      return applier?.pending ?? false
    },
    get applying(): boolean {
      return applier?.applying ?? false
    },
    get applyError(): Message[] | null {
      return applier?.error ?? null
    },
    async load() {
      if (state.saving) return
      const call = ++latest
      state.loading = true
      state.loadError = null
      try {
        const loaded = await options.read()
        if (call !== latest) return
        state.form = loaded.form as typeof state.form
        state.saved = { ...loaded.form } as typeof state.saved
        state.options = loaded.options as typeof state.options
        state.validations = {}
        state.saveError = null
      } catch (error) {
        if (call !== latest) return
        state.loadError = failure(error, options.errors.load)
      } finally {
        if (call === latest) state.loading = false
      }
    },
    async save(): Promise<boolean> {
      const form = state.form as Form | null
      if (!form || state.saving || state.applying) return false
      const blocked = (options.check ?? options.validator?.check)?.(form) ?? {}
      if (Object.keys(blocked).length > 0) {
        state.validations = blocked
        state.saveError = null
        return false
      }
      // A load that is still running read the values from before this save.
      latest++
      state.loading = false
      state.saving = true
      state.validations = {}
      state.saveError = null
      try {
        const outcome = await options.write(form)
        if (!outcome.saved) {
          const { validations, error } = splitRejection(form, options.errors.rejected, outcome)
          state.validations = validations
          state.saveError = error
          return false
        }
        // What the firewall holds is what the form shows.
        state.loadError = null
        state.saved = { ...form } as typeof state.saved
        await applySaved()
        return true
      } catch (error) {
        state.saveError = failure(error, options.errors.save)
        return false
      } finally {
        state.saving = false
      }
    },
    async apply() {
      if (!state.saving) await applier?.apply()
    },
    settle() {
      applier?.settle()
    },
  }) as unknown as SettingsFormSlice<Form, Options>
  return state
}
