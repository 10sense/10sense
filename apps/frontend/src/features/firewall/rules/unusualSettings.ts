import { bucketOf } from '../ruleList/ruleGroups'
import type { Rule } from '../ruleList/ruleListSlices'
import { advancedKeys } from './models'

/** A new rule's values as the firewall lists a rule's (`Rule.fields`), by field. */
export type BlankRule = Readonly<Record<string, string>>

/**
 * What a rule's card does not say by itself. The rest it always shows
 * (interface, version, protocol, source, destination, action, log), or it is
 * not about the traffic (sequence, description, categories).
 */
const settingKeys = [
  'direction',
  'quick',
  'received-on',
  'source_port',
  'gateway',
  ...advancedKeys,
] as const
export type SettingKey = (typeof settingKeys)[number]

/**
 * The settings of a rule that are not as in a new one, by the firewall's own
 * defaults. Generated rules list only some of their fields: one that is
 * missing, or empty, is not set.
 */
export const unusualSettings = (rule: Rule, blank: BlankRule): SettingKey[] =>
  settingKeys.filter((key) => {
    const value = rule.fields[key] ?? ''
    return value !== '' && value !== (blank[key] ?? '')
  })

/** An own rule of the legacy pages. The firewall also calls the rules it generates legacy. */
export const isLegacyRule = (rule: Rule) => rule.legacy && bucketOf(rule.rank) !== 'automatic'
