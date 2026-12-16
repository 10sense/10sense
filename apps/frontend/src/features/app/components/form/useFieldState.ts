import { computed } from 'vue'
import { useFormContext } from '@/features/app/composables/useFormChecks'

export interface FieldStateProps {
  id: string
  /** The field's key: its message, required and valid state come from the form's checks. */
  name?: string
  /** Instead of the form's message, e.g. from a record form's binder. */
  error?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** Passed its checks: the control shows so. */
  valid?: boolean
  help?: string
}

/**
 * A field wrapper's validation state: given by its props, or read by `name`
 * from the form's checks (`useFormChecks`). `describedBy` links the help and
 * the message, which the wrapper renders itself: Vuetify's message area is a
 * live region (`role="alert"`), so every message would be read out while the
 * user types; the wrappers set `hide-details` and show the message as before.
 */
export function useFieldState(props: FieldStateProps) {
  const form = useFormContext()
  const error = computed(() => props.error ?? (props.name ? form?.errorOf(props.name) : undefined))
  const required = computed(
    () => props.required || (props.name !== undefined && !!form?.isRequired(props.name))
  )
  const valid = computed(
    () => !error.value && (props.valid || (props.name !== undefined && !!form?.isValid(props.name)))
  )
  const describedBy = computed(
    () =>
      [props.help && `${props.id}-help`, error.value && `${props.id}-error`]
        .filter(Boolean)
        .join(' ') || undefined
  )
  return { error, required, valid, describedBy }
}
