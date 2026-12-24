import type { ModelDefaults } from '@shared/api/modelRules'
import { wireValue, type ModelField, type ModelValue, type ModelValues } from '@/lib/modelForm'
import { own } from '@/lib/own'

/** What the firewall has for a field without a default: a check box off, others empty. */
const unsetWire = (value: ModelValue, { option }: ModelField) =>
  typeof value === 'boolean' ? (option?.off ?? '0') : ''

const sortedList = (wire: string, separator = ',') => wire.split(separator).sort().join(separator)

/** Whether a value differs from the default, as the firewall has both; a list's order does not count. */
function isCustomized(value: ModelValue, field: ModelField, defaults: ModelDefaults): boolean {
  const current = wireValue(value, field)
  const initial = own(defaults, field.key) ?? unsetWire(value, field)
  return Array.isArray(value)
    ? sortedList(current, field.separator) !== sortedList(initial, field.separator)
    : current !== initial
}

/** How many of the fields differ from the model's defaults. */
export const countCustomized = (
  fields: readonly ModelField[],
  values: ModelValues,
  defaults: ModelDefaults
): number =>
  fields.filter((field) => {
    const value = values[field.key]
    return value !== undefined && isCustomized(value, field, defaults)
  }).length
