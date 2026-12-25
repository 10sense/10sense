import { msg, type Message } from '@shared/i18n/message'
import type { Constraint, FieldRule, ModelRules } from '@shared/api/modelRules'
import { wireValue, type ModelField, type ModelValues } from '@/lib/model/wire'
import { own } from '@/lib/own'
import { fieldTypes } from './fieldTypes'

/** By key, as the firewall receives them; null for a field the form does not hold. */
type Wire = (key: string) => string | null

/**
 * Upstream's constraints (models/OPNsense/Base/Constraints). One whose other
 * field is not in the form passes: only the firewall knows that field's value.
 */
function constraint(rule: Constraint, value: string, wire: Wire): Message | null {
  const empty = value === ''
  const others = 'fields' in rule ? rule.fields.map(wire) : []
  if (others.includes(null)) return null
  const filled = others.filter((other) => other !== '').length
  switch (rule.type) {
    case 'SetIf': {
      const other = wire(rule.field)
      return other !== null && empty && other === rule.check ? msg('app.validation.required') : null
    }
    case 'Depend':
    case 'Set':
      return empty && filled > 0 ? msg('app.validation.required') : null
    case 'AllOrNone':
      return (empty && filled > 0) || (!empty && filled < others.length)
        ? msg('app.validation.all_or_none')
        : null
    case 'SingleSelect': {
      const count = filled + (empty ? 0 : 1)
      if (count > 1) return msg('app.validation.single_select')
      return count === 0 && rule.required ? msg('app.validation.single_select_required') : null
    }
    case 'ComparedTo': {
      const other = wire(rule.field)
      if (empty || other === null || other === '' || isNaN(Number(value)) || isNaN(Number(other))) {
        return null
      }
      const [a, b] = [Number(value), Number(other)]
      const holds = { lt: a < b, lte: a <= b, gt: a > b, gte: a >= b, eq: a === b, neq: a !== b }
      return holds[rule.operator as keyof typeof holds] === false
        ? msg('app.validation.compared')
        : null
    }
  }
}

function maskCheck(rule: FieldRule, value: string): Message | null {
  if (!rule.mask) return null
  const pattern = new RegExp(rule.mask.source, rule.mask.flags)
  const perItem = rule.options?.MaskPerItem?.toUpperCase() === 'Y'
  const values = perItem ? value.split(rule.options?.FieldSeparator ?? ',') : [value]
  const bad = values.find((entry) => !pattern.test(entry))
  if (bad === undefined) return null
  return perItem && values.length > 1
    ? msg('app.validation.list_item', { value: bad })
    : msg('app.validation.format')
}

/** A field's first failure: required, then its type, its mask, then its constraints. */
function check(rule: FieldRule, value: string, wire: Wire): Message | null {
  if (value === '') {
    if (rule.required) return msg('app.validation.required')
  } else {
    const failed = (rule.type && fieldTypes[rule.type]?.(value, rule)) || maskCheck(rule, value)
    if (failed) return failed
  }
  for (const each of rule.constraints ?? []) {
    const failed = constraint(each, value, wire)
    if (failed) return failed
  }
  return null
}

/** The values as the firewall receives them, by key; null for a field the form does not hold. */
function wireOf(values: ModelValues, fields: readonly ModelField[]): Wire {
  const byKey = new Map(fields.map((field) => [field.key, field]))
  return (key) => {
    const field = byKey.get(key)
    const value = values[key]
    return field && value !== undefined ? wireValue(value, field).trim() : null
  }
}

/**
 * The fields that must have a value, given the others: those required by
 * themselves and those another field's value requires (e.g. the mail server of
 * an MX record). Of the fields the form holds, without `skip`.
 */
export function requiredFields(
  values: ModelValues,
  fields: readonly ModelField[],
  rules: ModelRules,
  skip: readonly string[] = []
): string[] {
  const wire = wireOf(values, fields)
  return fields.flatMap(({ key }) => {
    const rule = own(rules, key)
    if (!rule || values[key] === undefined || skip.includes(key)) return []
    const failed = check(rule, '', wire)
    return failed && 'key' in failed && failed.key === 'app.validation.required' ? [key] : []
  })
}

/**
 * Checks a form's values as the firewall would, with the rules generated from
 * its model (`@shared/api/generated/rules/<module>`): what fails would be
 * refused anyway. Only fields the form holds are checked; `skip` leaves out
 * others, e.g. those that do not apply to the values being edited.
 */
export function validateModel(
  values: ModelValues,
  fields: readonly ModelField[],
  rules: ModelRules,
  skip: readonly string[] = []
): Record<string, Message> {
  const wire = wireOf(values, fields)
  const errors: Record<string, Message> = {}
  for (const field of fields) {
    const rule = own(rules, field.key)
    const value = wire(field.key)
    if (!rule || value === null || skip.includes(field.key)) continue
    const failed = check(rule, value, wire)
    if (failed) errors[field.key] = failed
  }
  return errors
}
