import type { ModelField, ModelValues } from '@/lib/modelForm'
import { own } from '@/lib/own'

export interface ShownFieldsState {
  values: ModelValues
  errors: Record<string, string>
  /** Shows the advanced fields. */
  advanced?: boolean
  /** Keys not to show, e.g. those that do not apply to the record's type. */
  hidden?: readonly string[]
  /** Keys of the fields that must have a value. */
  required?: readonly string[]
}

const isEmpty = (values: Record<string, unknown>, key: string) =>
  [values[key] ?? ''].flat().join('').trim() === ''

/**
 * One of the fields keeps Save disabled: it has a message, or is empty though
 * required. So it must not be out of sight.
 */
export function needsAttention(
  keys: readonly string[],
  {
    values,
    errors,
    required,
  }: { values: object; errors: Record<string, string>; required?: readonly string[] }
): boolean {
  return keys.some(
    (key) =>
      own(errors, key) !== undefined ||
      ((required?.includes(key) ?? false) && isEmpty(values as Record<string, unknown>, key))
  )
}

/**
 * The fields `ModelFields` draws: those the values have (an `optional` field
 * the firewall lacks is left out), but not hidden ones, nor advanced ones
 * outside advanced mode. A field with an error always shows, and so does an
 * advanced field that is required and empty, which would otherwise keep Save
 * disabled out of sight.
 */
export function shownFields(
  fields: readonly ModelField[],
  { values, errors, advanced, hidden, required }: ShownFieldsState
): ModelField[] {
  return fields.filter(
    ({ key, advanced: isAdvanced }) =>
      values[key] !== undefined &&
      (own(errors, key) !== undefined ||
        (!hidden?.includes(key) &&
          (advanced || !isAdvanced || needsAttention([key], { values, errors, required }))))
  )
}
