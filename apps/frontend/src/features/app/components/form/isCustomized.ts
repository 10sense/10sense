import type { ModelDefaults } from '@shared/api/modelRules'
import { wireValue, type ModelField, type ModelValues } from '@/lib/model/wire'
import { own } from '@/lib/own'

const sortedList = (wire: string, separator = ',') => wire.split(separator).sort().join(separator)

/**
 * Whether a field's value differs from the model's default, as the firewall
 * has both; a list's order does not count, nor does a field without a known default.
 */
export function isCustomized(
  field: ModelField,
  values: ModelValues,
  defaults: ModelDefaults
): boolean {
  const value = values[field.key]
  const initial = own(defaults, field.key)
  if (value === undefined || initial === undefined) return false
  const current = wireValue(value, field)
  return Array.isArray(value)
    ? sortedList(current, field.separator) !== sortedList(initial, field.separator)
    : current !== initial
}
