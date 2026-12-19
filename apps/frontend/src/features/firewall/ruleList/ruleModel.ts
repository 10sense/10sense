import { bool, options, text } from '@/lib/modelSchema'

/**
 * The fields every rule has (Filter.xml), for its page's model: the
 * organisation section, logging and the audit. The audit is shown, never
 * written, but for the note.
 */
export const ruleFields = {
  enabled: bool(),
  sequence: text(),
  categories: options(),
  description: text(),
  log: bool(),
  'audit.created.username': text({ readonly: true }),
  'audit.created.time': text({ readonly: true }),
  'audit.created.description': text({ readonly: true }),
  'audit.updated.username': text({ readonly: true }),
  'audit.updated.time': text({ readonly: true }),
  'audit.updated.description': text({ readonly: true }),
  'audit.userdata.note': text(),
} as const
