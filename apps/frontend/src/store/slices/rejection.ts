import { msg, text, type Message } from '@shared/i18n/message'

/** Why the firewall did not save a form, as a form shows it. */
export interface Rejection {
  /** Messages by field of the form. */
  validations: Record<string, string>
  /** Everything else; null when every message belongs to a field. */
  error: Message[] | null
}

/**
 * A message's key that has a place in `form`: one of its fields, or one item
 * of a list field, `<field>.<index>` (a link's `localip.1`, of its second port).
 */
export function showsOn(form: object, key: string): boolean {
  if (Object.hasOwn(form, key)) return true
  const item = /^(.+)\.(\d+)$/.exec(key)
  return (
    item !== null &&
    Object.hasOwn(form, item[1]!) &&
    Array.isArray((form as Record<string, unknown>)[item[1]!])
  )
}

/**
 * Sorts the messages of a rejected save. One for a field that has no place in
 * `form` (`showsOn`) has no place next to a control: it goes to the general error, with the
 * name of the field, after `rejected` ("The firewall did not save the route.").
 */
export function splitRejection(
  form: object,
  rejected: Message,
  { validations = {}, messages = [] }: { validations?: Record<string, string>; messages?: string[] }
): Rejection {
  const shown: Record<string, string> = {}
  const general = messages.map(text)
  for (const [field, message] of Object.entries(validations)) {
    if (showsOn(form, field)) shown[field] = message
    else general.push(msg('errors.field', { field, message }))
  }
  const isGeneral = general.length > 0 || Object.keys(shown).length === 0
  return { validations: shown, error: isGeneral ? [rejected, ...general] : null }
}
