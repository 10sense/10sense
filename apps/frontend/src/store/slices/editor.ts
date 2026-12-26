import { reactive, ref } from 'vue'
import { fieldErrors, SaveResultSchema } from '@shared/zod/common.dto'
import type { ParseKeys } from 'i18next'
import { msg, type Message, type MessageParams } from '@shared/i18n/message'
import { failure, isRefusal, isNotFound } from '@/lib/apiErrors'
import { bus, type Notification } from '@/lib/bus'
import type { ApplySlice } from './apply'
import { holdsSave, type FormValidator } from '@/features/app/validation/formValidator'
import { showsOn, splitRejection } from './rejection'

/**
 * Messages by field: the firewall's text, shown verbatim, or a message of the
 * form's own checks, translated where it is shown.
 */
export type FieldMessages = Record<string, string | Message>

/**
 * The form to send: the `skip` fields that would fail their checks as `loaded`,
 * which the firewall holds, or starts a new record with. It would refuse their
 * invalid values although the form does not show them.
 */
export function withoutInvalid<Form extends object>(
  form: Form,
  loaded: Form,
  skip: readonly string[],
  check: (form: Form) => object
): Form {
  const failing = skip.length > 0 ? check(form) : {}
  const restored = skip
    .filter((key) => key in failing)
    .map((key) => [key, loaded[key as keyof Form]])
  return { ...form, ...Object.fromEntries(restored) }
}

export interface EditorSlice<Form, Detail> {
  /** null until a record has loaded. */
  detail: Detail | null
  /** The values of a new record; null until `loadDefaults` has them. */
  defaults?: Form | null
  loading: boolean
  loadError: Message[] | null
  /** Opening the record was refused, for a missing privilege. Not said of a save. */
  readonly denied: boolean
  /** Messages by field of the form. */
  validations: FieldMessages
  /** The form's own checks, for the form to run as the user types; null without. */
  validator: FormValidator<Form> | null
  saving: boolean
  /** Why the record was not saved, beyond `validations`. */
  saveError: Message[] | null
  /** Loads a record for editing, or the defaults when `id` is omitted. */
  open(id?: string): Promise<void>
  /**
   * Loads `defaults` for the open record, to compare it with. They are extra:
   * a failure leaves them null and tells nobody.
   */
  loadDefaults?(): Promise<void>
  /**
   * Returns true when the firewall accepted the record. `skip` names the fields
   * that do not apply to the form: none of them blocks the save, and one that
   * would fail its check is sent as it was loaded.
   */
  save(form: Form, skip?: readonly string[]): Promise<boolean>
  /** Drops the record: its drawer is gone. A save that still runs goes on. */
  close(): void
  /**
   * The firewall's own checks of the form, as saving would run them, without
   * saving: messages by field (none when it passes), or null when it could not
   * check. Absent when the store has no such request, or once the firewall
   * lacks it (the plugin's `model/validate`).
   */
  verify?(form: Form): Promise<FieldMessages | null>
}

export interface SavedMessage {
  key: ParseKeys
  params?: MessageParams
}

export interface EditorOptions<Form, Detail> {
  /** Complete sentences for the failures, e.g. "Could not save the route." */
  errors: {
    load: Message
    save: Message
    /** The firewall answered but did not save. Any messages that belong to no field follow. */
    rejected: Message
  }
  /**
   * Notifications after a save. Each takes `{name}` (see `describe`) and ends
   * by telling the user to apply.
   */
  notify: { created: ParseKeys; saved: ParseKeys }
  /**
   * The source that the save leaves to apply: the notification goes to its
   * list of changes (and marks it pending). Without it, the notification is a
   * plain toast.
   */
  apply?: ApplySlice
  /** Model path prefix of the validation keys. */
  prefix: string
  /**
   * Keys of the form that are shown but not edited. A message on one has no
   * control to show at, and nothing the user can fix: it goes to the general
   * error of a save, and a live check ignores it.
   */
  readonly?: readonly string[]
  /** Returns the detail or throws. */
  read(id?: string): Promise<Detail>
  /**
   * Returns the raw response, parsed with `SaveResultSchema`. A `messages` array
   * of strings in it is for what belongs to no field: shown as it is in the save
   * error, after `errors.rejected`.
   */
  write(detail: Detail, form: Form): Promise<unknown>
  /**
   * Posts the form to the firewall's check without saving (see `verify` of
   * the slice); returns the raw response, parsed with `SaveResultSchema`.
   */
  verify?(detail: Detail, form: Form): Promise<unknown>
  /**
   * Client-side validations, leaving out the `skip` fields as a `FormValidator`
   * does. A non-empty result blocks the request.
   */
  check?(form: Form, skip?: readonly string[]): FieldMessages
  /**
   * Checks to run as the user types; also those before the request, without
   * `check`, where they hold the save (`holdsSave`).
   */
  validator?: FormValidator<Form>
  /** Rewrites field keys, e.g. folds several model fields into one control. */
  mapErrors?(errors: Record<string, string>): Record<string, string>
  /** The record's name in the "saved" notification, without quotes. */
  describe(form: Form, detail: Detail): string
  /**
   * Runs after an accepted save, e.g. reload the list and mark pending. May
   * return another notification message (given `name` as a parameter), for
   * when the save did more than save, as in "saved without GW_OLD".
   */
  onSaved(detail: Detail, form: Form): void | SavedMessage | Promise<void | SavedMessage>
}

/** The messages that a `write` adds to its answer, for what belongs to no field. */
function refusalMessages(result: object): string[] {
  const { messages } = result as { messages?: unknown }
  return Array.isArray(messages) ? messages.filter((m): m is string => typeof m === 'string') : []
}

export function editorSlice<Form extends object, Detail extends { id: string | null; form: Form }>(
  options: EditorOptions<Form, Detail>
): EditorSlice<Form, Detail> {
  /** Counts the records opened and closed. */
  let latest = 0
  const denied = ref(false)

  /** The form without its read-only keys: where a message can show. */
  const editable = (form: Form): object =>
    Object.fromEntries(Object.entries(form).filter(([key]) => !options.readonly?.includes(key)))

  function reset() {
    latest++
    state.detail = null
    state.defaults = null
    state.loading = false
    state.loadError = null
    denied.value = false
    state.validations = {}
    state.saving = false
    state.saveError = null
  }

  const check = (form: Form, skip?: readonly string[]): FieldMessages =>
    (options.check ?? options.validator?.check)?.(form, skip) ?? {}

  /** Why a save failed whose record is no longer open, so that nothing shows it. */
  function notifyFailure(message: Message[]) {
    bus.emit('notify', { severity: 'danger', message })
  }

  const state = reactive({
    detail: null as Detail | null,
    defaults: null as Form | null,
    validator: options.validator ?? null,
    loading: false,
    loadError: null as Message[] | null,
    get denied(): boolean {
      return denied.value
    },
    validations: {} as FieldMessages,
    saving: false,
    saveError: null as Message[] | null,
    async open(id?: string) {
      reset()
      const call = latest
      state.loading = true
      try {
        const detail = await options.read(id)
        if (call !== latest) return
        state.detail = detail
      } catch (error) {
        if (call !== latest) return
        state.loadError = failure(error, options.errors.load)
        denied.value = isRefusal(state.loadError)
      } finally {
        if (call === latest) state.loading = false
      }
    },
    async loadDefaults() {
      const detail = state.detail as Detail | null
      if (!detail || state.defaults) return
      const call = latest
      try {
        const { form } = detail.id === null ? detail : await options.read()
        if (call === latest) state.defaults = { ...form } as unknown as typeof state.defaults
      } catch {
        // Without defaults there is nothing to compare with.
      }
    },
    async save(form: Form, skip: readonly string[] = []): Promise<boolean> {
      const detail = state.detail as Detail | null
      if (!detail) return false
      const call = latest
      state.saveError = null
      state.validations = {}
      // The firewall decides on what an advisory validator finds, when it checks too.
      const holds = options.check !== undefined || holdsSave(options.validator, state.verify)
      const blocked = holds ? check(form, skip) : {}
      if (Object.keys(blocked).length > 0) {
        state.validations = blocked
        return false
      }
      state.saving = true
      try {
        const sent = withoutInvalid(form, detail.form, skip, check)
        const result = SaveResultSchema.parse(await options.write(detail, sent))
        if (result.result !== 'saved') {
          const isOpen = call === latest
          const errors = fieldErrors(result, options.prefix)
          // Once the record is closed, no field is there to show its message.
          const { validations, error } = splitRejection(
            isOpen ? editable(sent) : {},
            options.errors.rejected,
            {
              validations: options.mapErrors ? options.mapErrors(errors) : errors,
              messages: refusalMessages(result),
            }
          )
          if (isOpen) {
            state.validations = validations
            state.saveError = error
          } else if (error) {
            notifyFailure(error)
          }
          return false
        }
        // Both are read first: reloading may change what they look at.
        const name = options.describe(sent, detail)
        const key = detail.id === null ? options.notify.created : options.notify.saved
        const override = await options.onSaved(detail, sent)
        // Each says to apply the changes: the pending-changes menu shows it.
        const saved: Notification = {
          severity: 'success',
          message: override ? msg(override.key, { name, ...override.params }) : msg(key, { name }),
        }
        if (options.apply) options.apply.mark(saved)
        else bus.emit('notify', saved)
        return true
      } catch (error) {
        const message = failure(error, options.errors.save)
        if (call === latest) state.saveError = message
        else notifyFailure(message)
        return false
      } finally {
        if (call === latest) state.saving = false
      }
    },
    close: reset,
  }) as unknown as EditorSlice<Form, Detail>

  const verify = options.verify
  if (verify) {
    state.verify = async (form: Form) => {
      const detail = state.detail as Detail | null
      if (!detail) return null
      try {
        const all = fieldErrors(SaveResultSchema.parse(await verify(detail, form)), options.prefix)
        const errors = options.mapErrors ? options.mapErrors(all) : all
        // Only the form's own fields and their items (`showsOn`): a message on one it does not have could
        // be neither shown nor fixed, yet would keep Save disabled (a new
        // OpenVPN instance's `vpnid`, which add_* numbers). A save still
        // reports it, in the rejected alert.
        const known = editable(form)
        return Object.fromEntries(Object.entries(errors).filter(([key]) => showsOn(known, key)))
      } catch (error) {
        // No check here (`model/validate` of a controller that is not MVC), or no plugin: stop asking.
        if (isNotFound(error)) delete state.verify
        return null
      }
    }
  }
  return state
}
