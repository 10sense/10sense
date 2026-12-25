import type { Message } from '@shared/i18n/message'
import type { ModelRules } from '@shared/api/modelRules'
import type { ModelField, ModelValues } from '@/lib/model/wire'
import { own } from '@/lib/own'
import { inputModeOf } from './fieldTypes'
import { requiredFields, validateModel } from './validateModel'

/**
 * A form's own checks, for a form to run as the user types. `skip` leaves out
 * fields that do not apply to the values being edited.
 */
export interface FormValidator<Form> {
  /** Messages by field: what the firewall would refuse. */
  check(form: Form, skip?: readonly string[]): Record<string, Message>
  /** The fields that must have a value, given the others. */
  required(form: Form, skip?: readonly string[]): readonly string[]
  /** Whether a field has any checks, so that passing them means something. */
  covers(key: string): boolean
  /**
   * The checks may be stricter than the firewall's (rules generated from its
   * model): where the firewall checks the form too (`verify`), a failure shows
   * its message and the firewall decides. Without it, a failure holds the save.
   */
  advisory?: boolean
  /** The firewall numbers the field itself (AutoNumberField): a new record's value is the next free one. */
  numbered?(key: string): boolean
  /** The keyboard for a field that only takes a number (`inputModeOf`). */
  inputmode?(key: string): 'numeric' | 'decimal' | undefined
}

/**
 * A validator's failure holds the save: always, or for an `advisory` one only
 * while the firewall does not check the form itself (`verify`).
 */
export const holdsSave = (
  validator: Pick<FormValidator<never>, 'advisory'> | null | undefined,
  verify: unknown
): boolean => !!validator && !(validator.advisory && verify !== undefined)

/**
 * The checks of model fields, with the rules generated from the model, which
 * are `advisory`. `strict` is for rules written by hand to hold what the
 * firewall would take.
 */
export function modelValidator(
  fields: readonly ModelField[],
  rules: ModelRules,
  { strict = false }: { strict?: boolean } = {}
): FormValidator<ModelValues> {
  // The firewall fills in what the form only shows.
  const edited = fields.filter((field) => !field.readonly)
  return {
    check: (form, skip) => validateModel(form, edited, rules, skip),
    required: (form, skip) => requiredFields(form, edited, rules, skip),
    covers: (key) => own(rules, key) !== undefined,
    advisory: !strict,
    numbered: (key) => own(rules, key)?.type === 'AutoNumberField',
    inputmode: (key) => {
      const rule = own(rules, key)
      return rule && inputModeOf(rule)
    },
  }
}
