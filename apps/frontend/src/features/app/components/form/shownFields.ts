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

const isEmpty = (values: ModelValues, key: string) => [values[key]].flat().join('').trim() === ''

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
          (advanced ||
            !isAdvanced ||
            ((required?.includes(key) ?? false) && isEmpty(values, key)))))
  )
}
