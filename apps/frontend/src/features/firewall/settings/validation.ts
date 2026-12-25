import type { ModelRules } from '@shared/api/modelRules'
import type { ModelField, ModelValues } from '@/lib/model/wire'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'
import { hiddenFields } from './fields'

// By hand from OPNsense 27.1's Filter.xml and Filter.php: the OpenAPI baseline
// that `@shared/api/generated/rules` comes from has no settings yet. Stricter
// than the firewall in two places, where it accepts what cannot work: the
// adaptive timeouts' order, and syncookies above 100 %.
const rules: ModelRules = {
  'filter.source_tracking_timeout': { type: 'IntegerField', min: 0 },
  'filter.maximum_states': { type: 'IntegerField', min: 1 },
  'filter.maximum_fragments': { type: 'IntegerField', min: 1 },
  'filter.maximum_table_entries': { type: 'IntegerField', min: 1 },
  'filter.adaptive_start': {
    type: 'IntegerField',
    min: 0,
    constraints: [{ type: 'Set', fields: ['filter.adaptive_end'] }],
  },
  'filter.adaptive_end': {
    type: 'IntegerField',
    min: 0,
    constraints: [
      { type: 'Set', fields: ['filter.adaptive_start'] },
      { type: 'ComparedTo', field: 'filter.adaptive_start', operator: 'gte' },
    ],
  },
  'filter.syncookies_adaptive_start': {
    type: 'IntegerField',
    required: true,
    min: 0,
    max: 100,
    constraints: [{ type: 'ComparedTo', field: 'filter.syncookies_adaptive_end', operator: 'gte' }],
  },
  'filter.syncookies_adaptive_end': { type: 'IntegerField', required: true, min: 0, max: 100 },
  'alias.aliases_resolve_interval': { type: 'IntegerField', min: 1 },
}

/** The checks of a tab's fields, without those that do not apply. */
export function settingsValidator(fields: readonly ModelField[]): FormValidator<ModelValues> {
  const validator = modelValidator(fields, rules, { strict: true })
  const skipped = (form: ModelValues, skip: readonly string[] = []) => [
    ...skip,
    ...hiddenFields(form),
  ]
  return {
    ...validator,
    check: (form, skip) => validator.check(form, skipped(form, skip)),
    required: (form, skip) => validator.required(form, skipped(form, skip)),
  }
}
