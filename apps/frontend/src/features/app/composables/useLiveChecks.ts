import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { isSame } from './isSame'
import type { FormValidator } from '@/features/app/validation/formValidator'

/**
 * A form's own checks as the user types (see `FormValidator`). A field the
 * user changed shows its message at once. One they have not shows it only when
 * it is not "Enter a value.": the required marker says that, and an empty
 * field does not turn red before it is filled in. With `reveal` it shows that
 * one too. `valid` lists the changed fields that have checks and pass them, to
 * show as such. `invalid` is true while any check fails, to keep Save disabled.
 */
export function useLiveChecks<F extends object>(
  draft: MaybeRefOrGetter<F | null>,
  /** The values as loaded or saved, to tell what changed. */
  saved: MaybeRefOrGetter<F | null | undefined>,
  validator: MaybeRefOrGetter<FormValidator<F> | null | undefined>,
  /** Fields that do not apply to the values being edited. */
  skip: MaybeRefOrGetter<readonly string[]> = [],
  /** Every failing field shows its message, untouched or not. */
  reveal: () => boolean = () => false
) {
  const { render } = useMessage()

  const failures = computed(() => {
    const form = toValue(draft)
    const checks = toValue(validator)
    return form && checks ? checks.check(form, toValue(skip)) : {}
  })

  const changed = (field: string) => {
    const now = (toValue(draft) ?? {}) as Record<string, unknown>
    const then = (toValue(saved) ?? {}) as Record<string, unknown>
    return !isSame(now[field], then[field])
  }

  const errors = computed(() => {
    const shown: Record<string, string> = {}
    for (const [field, message] of Object.entries(failures.value)) {
      const isRequired = 'key' in message && message.key === 'app.validation.required'
      if (reveal() || changed(field) || !isRequired) shown[field] = render(message)
    }
    return shown
  })

  const required = computed(() => {
    const form = toValue(draft)
    const checks = toValue(validator)
    return form && checks ? checks.required(form, toValue(skip)) : []
  })

  const valid = computed(() => {
    const checks = toValue(validator)
    const skipped = toValue(skip)
    return Object.keys(toValue(draft) ?? {}).filter(
      (field) =>
        checks?.covers(field) &&
        !skipped.includes(field) &&
        failures.value[field] === undefined &&
        changed(field)
    )
  })

  const invalid = computed(() => Object.keys(failures.value).length > 0)

  return { errors, required, valid, invalid }
}
