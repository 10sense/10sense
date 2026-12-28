import { reactive } from 'vue'
import type { ParseKeys } from 'i18next'
import { fieldErrors, SaveResultSchema } from '@shared/zod/common.dto'
import { msg, type Message } from '@shared/i18n/message'
import { failure, isNotFound } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { applySlice, type ApplySlice } from './apply'
import { createLoader, type Loader } from './loader'
import { notifyDone } from './notify'
import { holdsSave, type FormValidator } from '@/features/app/validation/formValidator'
import { withoutInvalid, type FieldMessages } from './editor'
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
  /**
   * The firewall's own checks of the form, as saving would run them, without
   * saving or applying: messages by field (none when it passes), or null when
   * it could not check. Absent when the store has no such request, or once the
   * firewall lacks it (the plugin's `model/validate`, `settings/validate`).
   */
  verify?(form: Form): Promise<FieldMessages | null>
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
   * Loads unless the settings are there and the last load did not fail, for a
   * caller that needs what another may have loaded already. It joins a load
   * that is running: the promise resolves once that has ended.
   */
  ensureLoaded(): Promise<void>
  /**
   * Saves `form` and applies it. Returns true when the firewall saved it, also
   * when applying it failed (see `pending`). Does nothing while a save or a
   * retry runs. `skip` names the fields that do not apply to the values: none
   * of them blocks the save, and one that would fail its checks is sent as saved.
   */
  save(skip?: readonly string[]): Promise<boolean>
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
  /**
   * For a form that saves without applying it (no `reconfigure`): the source
   * that its save leaves to apply, which lists `saved` besides the toast.
   */
  apply?: ApplySlice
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
  /**
   * Posts the form as `write` would, to a request that checks it and saves
   * nothing, and returns the raw `{ result, validations }`. Never reconfigures.
   */
  verify?(form: Form): Promise<unknown>
  /** The model path to remove from the messages of `verify`, as in `fieldErrors`. */
  prefix?: string
  /** Client-side validations. A non-empty result blocks the request. */
  check?(form: Form, skip?: readonly string[]): FieldMessages
  /**
   * Checks to run as the user types; also those before the request, without
   * `check`, where they hold the save (`holdsSave`).
   */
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
  const { id, reconfigure } = options
  const applier = reconfigure
    ? applySlice({ applied: options.saved, id, run: () => reconfigure() })
    : null

  /**
   * Applies, and tells in a toast that it worked: there is no button for it.
   * A failure is `applyError`, which the form shows for as long as it holds (a
   * toast would stay after the next try has worked). It is reported as
   * `action:failed`, and so notified only when no form is there to show it.
   */
  async function applyAndTell(slice: ApplySlice): Promise<boolean> {
    const result = await slice.apply()
    if (result.ok) bus.emit('notify', { severity: 'success', message: result.message, id })
    else bus.emit('action:failed', { action: state, message: result.error })
    return result.ok
  }

  async function applySaved() {
    if (!applier) {
      notifyDone({ severity: 'success', message: msg(options.saved), id }, options.apply)
      return
    }
    // Only now: "saved but not applied" must not show while the save runs.
    // No `notifyDone`: the toast already says that applying failed.
    if (!(await applyAndTell(applier))) {
      applier.mark({ severity: 'success', message: msg(options.saved), id })
    }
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
    // Not during a save, whose values a load could miss.
    async load() {
      if (!state.saving) await loader.load()
    },
    async ensureLoaded() {
      if (!state.saving) await loader.ensureLoaded()
    },
    async save(skip: readonly string[] = []): Promise<boolean> {
      const edited = state.form as Form | null
      if (!edited || state.saving || state.applying) return false
      const check = (form: Form, skipped?: readonly string[]) =>
        (options.check ?? options.validator?.check)?.(form, skipped) ?? {}
      // The firewall decides on what an advisory validator finds, when it checks too.
      const holds = options.check !== undefined || holdsSave(options.validator, state.verify)
      const blocked = holds ? check(edited, skip) : {}
      if (Object.keys(blocked).length > 0) {
        state.validations = blocked
        state.saveError = null
        return false
      }
      // The form shows what is sent, and so what the firewall then holds.
      const form = Object.assign(
        edited,
        withoutInvalid(edited, (state.saved ?? edited) as Form, skip, check)
      )
      // A load that is still running read the values from before this save.
      loader.drop()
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
      if (!state.saving && applier) await applyAndTell(applier)
    },
    settle() {
      applier?.settle()
    },
  }) as unknown as SettingsFormSlice<Form, Options>

  const loader: Loader<[]> = createLoader({
    // The loader's `error` is the form's `loadError`.
    state: () => ({
      get loading() {
        return state.loading
      },
      set loading(loading: boolean) {
        state.loading = loading
      },
      get error() {
        return state.loadError
      },
      set error(error: Message[] | null) {
        state.loadError = error
      },
    }),
    // A save leaves what the firewall holds, as a load does.
    hasAnswer: () => state.saved !== null,
    fetch: () => options.read(),
    receive(loaded: { form: Form; options: Options }) {
      state.form = loaded.form
      state.saved = { ...loaded.form }
      state.options = loaded.options
      state.validations = {}
      state.saveError = null
    },
    describeError: (error) => failure(error, options.errors.load),
  })

  const verify = options.verify
  if (verify) {
    state.verify = async (form: Form) => {
      try {
        const all = fieldErrors(SaveResultSchema.parse(await verify(form)), options.prefix ?? '')
        // Only the form's own fields: one the form lacks could be neither shown
        // nor fixed, yet would keep Save disabled. A save still reports it.
        return Object.fromEntries(Object.entries(all).filter(([key]) => key in form))
      } catch (error) {
        // No check here (`model/validate` of a controller that is not MVC), or no plugin: stop asking.
        if (isNotFound(error)) delete state.verify
        return null
      }
    }
  }
  return state
}
