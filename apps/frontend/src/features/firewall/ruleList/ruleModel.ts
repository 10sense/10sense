import { bool, options, text } from '@/lib/model/schema'

/**
 * The organisation section of a rule (Filter.xml), for its page's model.
 * Destination NAT names these differently and declares its own.
 */
export const ruleOrganization = {
  enabled: bool(),
  sequence: text(),
  categories: options(),
  description: text(),
} as const

/**
 * What every rule has besides (Filter.xml, DNat.xml): logging and the audit.
 * The audit is shown, never written, but for the note.
 */
export const ruleOptions = {
  log: bool(),
  'audit.created.username': text({ readonly: true }),
  'audit.created.time': text({ readonly: true }),
  'audit.created.description': text({ readonly: true }),
  'audit.updated.username': text({ readonly: true }),
  'audit.updated.time': text({ readonly: true }),
  'audit.updated.description': text({ readonly: true }),
  'audit.userdata.note': text(),
} as const
