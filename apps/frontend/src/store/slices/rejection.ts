import { msg, text, type Message } from '@shared/i18n/message'

/** Why the firewall did not save a form, as a form shows it. */
export interface Rejection {
  /** Messages by field of the form. */
  validations: Record<string, string>
  /** Everything else; null when every message belongs to a field. */
  error: Message[] | null
}

/**
 * Sorts the messages of a rejected save. One for a field that is not a key of
 * `form` has no place next to a control: it goes to the general error, with the
 * name of the field, after `rejected` ("The firewall did not save the route.").
 */
export function splitRejection(
  form: object,
  rejected: Message,
  { validations = {}, messages = [] }: { validations?: Record<string, string>; messages?: string[] }
): Rejection {
  const shown: Record<string, string> = {}
  const fields = new Set(Object.keys(form))
  const general = messages.map(text)
  for (const [field, message] of Object.entries(validations)) {
    if (fields.has(field)) shown[field] = message
    else general.push(msg('errors.field', { field, message }))
  }
  const isGeneral = general.length > 0 || Object.keys(shown).length === 0
  return { validations: shown, error: isGeneral ? [rejected, ...general] : null }
}
