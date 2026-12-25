import type { ModelField, ModelValues } from '@/lib/model/wire'
import { own } from '@/lib/own'

export interface ShownFieldsState {
  values: ModelValues
  errors: Record<string, string>
  /** Keys not to show, e.g. those that do not apply to the record's type. */
  hidden?: readonly string[]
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
 * the firewall lacks is left out), but not hidden ones. A field with an error
 * always shows.
 */
export function shownFields(
  fields: readonly ModelField[],
  { values, errors, hidden }: ShownFieldsState
): ModelField[] {
  return fields.filter(
    ({ key }) =>
      values[key] !== undefined && (own(errors, key) !== undefined || !hidden?.includes(key))
  )
}
