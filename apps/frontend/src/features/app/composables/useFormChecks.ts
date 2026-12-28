import {
  computed,
  inject,
  provide,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import type { Message } from '@shared/i18n/message'
import type { FieldMessages } from '@/store/slices/editor'
import { holdsSave, type FormValidator } from '@/features/app/validation/formValidator'
import type { FormFieldsContext } from '@/features/app/components/form/settingsLayout'
import { isSame } from './isSame'
import { useFieldErrors } from './useFieldErrors'
import { useLiveChecks } from './useLiveChecks'
import { useRemoteChecks } from './useRemoteChecks'

/** What the field wrappers read by their `name`, and the detail drawer by `dirty`. */
export interface FormChecksContext {
  errorOf(field: string): string | undefined
  isRequired(field: string): boolean
  isValid(field: string): boolean
  /** The keyboard for a field that only takes a number, by the form's own checks. */
  inputmodeOf(field: string): 'numeric' | 'decimal' | undefined
  /** Unsaved edits: a field differs from the values as loaded or saved, or holds text (`hold`). */
  dirty: ComputedRef<boolean>
  /**
   * A field, by its id, holds text that is not yet a value it can take (an
   * IpField's typed address that does not parse): the form is invalid and dirty
   * until it lets go, as the text is fixed, cleared or the field goes.
   */
  hold(id: string, held: boolean): void
  /**
   * An attempt to save while a check fails: from now on every field that holds
   * the save shows its message, also an empty one the user has not touched.
   */
  reveal(): void
  /** The attempts to save (`reveal`) since the values loaded. */
  attempts: Readonly<Ref<number>>
  /** The form's model fields, for what places them by key; undefined in a form without. */
  readonly fields: FormFieldsContext | undefined
}

export const formChecksKey: InjectionKey<FormChecksContext> = Symbol('formChecks')

/** The form's checks, for a field wrapper or the drawer; null outside a form. */
export const useFormContext = () => inject(formChecksKey, null)

export interface FormChecksOptions<F extends object> {
  /** The values being edited; null until loaded. */
  values: Ref<F | null>
  /** The values as loaded or saved, to tell what changed. */
  saved: MaybeRefOrGetter<F | null | undefined>
  /** The form's own checks (`FormValidator`). */
  validator: MaybeRefOrGetter<FormValidator<F> | null | undefined>
  /** The firewall's own checks (`EditorSlice.verify`, `SettingsFormSlice.verify`). */
  verify: () => ((form: F) => Promise<FieldMessages | null>) | undefined
  /** The firewall's answer to the last save, by field. */
  validations: Ref<Record<string, string | Message>>
  /** As in `useFieldErrors`. */
  dependsOn?: Partial<Record<keyof F & string, (keyof F & string)[]>>
  /** Fields that do not apply to the values, which the checks leave out. */
  skip?: () => readonly string[]
  /** The form's model fields (`FormChecksContext.fields`), read when a field in it asks. */
  fields?: () => FormFieldsContext | undefined
  /**
   * The values are a record that the firewall holds: what it refuses in them
   * shows from the start. Not for a new record, whose required fields are empty.
   */
  stored?: () => boolean
}

/**
 * A form's validation state: the firewall's answer to a save
 * (`useFieldErrors`), the form's own checks as the user types
 * (`useLiveChecks`) and the firewall's checks shortly after
 * (`useRemoteChecks`), merged in that order, the later winning; the checks of
 * an advisory validator come first where the firewall checks too. The field
 * wrappers inside read their state by `name` from what this provides; Vuetify
 * shows a field's message from `error-messages` and runs no checks itself.
 */
export function useFormChecks<F extends object>({
  values,
  saved,
  validator,
  verify,
  validations,
  dependsOn,
  skip = () => [],
  fields,
  stored = () => false,
}: FormChecksOptions<F>) {
  const attempts = ref(0)
  watch(values, (now) => {
    if (!now) attempts.value = 0
  })
  function reveal() {
    attempts.value++
  }
  /** Every field that holds the save shows its message, untouched or not. */
  const revealed = computed(() => stored() || attempts.value > 0)
  /** The validator's failures hold the save (`holdsSave`): not those of an advisory one where the firewall checks too. */
  const validatorHolds = computed(() => holdsSave(toValue(validator), verify()))

  const answered = useFieldErrors(values, validations, dependsOn)
  // An advisory validator's rule is no reason why the form does not save.
  const live = useLiveChecks(
    values,
    saved,
    validator,
    skip,
    () => revealed.value && validatorHolds.value
  )
  const remote = useRemoteChecks(values, saved, verify, skip, () => revealed.value)

  // An advisory validator's message gives way to the firewall's own, also to
  // its answer to a save: that one is about what it refused.
  const errors = computed<Record<string, string>>(() =>
    validatorHolds.value
      ? { ...answered.errors.value, ...live.errors.value, ...remote.errors.value }
      : { ...live.errors.value, ...answered.errors.value, ...remote.errors.value }
  )
  const required = computed(() => [...new Set([...live.required.value, ...remote.required.value])])
  const valid = computed(() =>
    [...new Set([...live.valid.value, ...remote.valid.value])].filter(
      (field) => errors.value[field] === undefined
    )
  )
  /** The ids of the fields that hold text they cannot take (`FormChecksContext.hold`). */
  const held = ref<ReadonlySet<string>>(new Set())
  function hold(id: string, isHeld: boolean) {
    if (held.value.has(id) === isHeld) return
    const next = new Set(held.value)
    if (isHeld) next.add(id)
    else next.delete(id)
    held.value = next
  }
  /**
   * A check fails, the form's or the firewall's: Save stays disabled. An
   * advisory validator's failure only shows where the firewall checks too.
   */
  const invalid = computed(
    () =>
      (live.invalid.value && validatorHolds.value) || remote.invalid.value || held.value.size > 0
  )
  /**
   * What keeps a field from being out of sight (`needsAttention`): the
   * messages and the required fields, without those of an advisory validator
   * where the firewall checks too, which do not hold the save.
   */
  const holding = computed(() =>
    validatorHolds.value
      ? { errors: errors.value, required: required.value }
      : {
          errors: { ...answered.errors.value, ...remote.errors.value },
          required: remote.required.value,
        }
  )
  /** A change waits for the firewall's answer: Save waits too. */
  const pending = computed(() => remote.pending.value)
  const dirty = computed(() => {
    const now = (values.value ?? {}) as Record<string, unknown>
    const then = (toValue(saved) ?? {}) as Record<string, unknown>
    return (
      values.value !== null &&
      (held.value.size > 0 || Object.keys(now).some((key) => !isSame(now[key], then[key])))
    )
  })

  provide(formChecksKey, {
    errorOf: (field) => errors.value[field],
    isRequired: (field) => required.value.includes(field),
    isValid: (field) => valid.value.includes(field),
    inputmodeOf: (field) => toValue(validator)?.inputmode?.(field),
    dirty,
    hold,
    reveal,
    attempts,
    get fields() {
      return fields?.()
    },
  })

  return {
    errors,
    /** Only the firewall's answer to the save, for the error summary. */
    submitErrors: answered.errors,
    required,
    holding,
    valid,
    invalid,
    pending,
    dirty,
    reveal,
    attempts,
    markSubmitted: answered.markSubmitted,
  }
}
