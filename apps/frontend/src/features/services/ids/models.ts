import { bool, defineModel, option, options, text } from '@/lib/model/schema'

// The intrusion detection records as the model stores them
// (models/OPNsense/IDS/IDS.xml), each in the order of its dialog
// (controllers/OPNsense/IDS/forms/dialog*.xml) but for its description, which
// comes after Enabled.

/** A user defined rule: traffic matched by address or fingerprint. */
export const userRuleModel = defineModel({
  enabled: bool(),
  description: text(),
  source: text(),
  destination: text(),
  fingerprint: text(),
  action: option(),
  bypass: bool(),
})

/**
 * A policy, which changes the action of the rules it matches. Its Rules
 * (`content`) are the metadata the policy matches, drawn by `PolicyContent`.
 */
export const policyModel = defineModel({
  enabled: bool(),
  description: text(),
  prio: text(),
  rulesets: options(),
  action: options(),
  new_action: option(),
  content: options(),
})

/**
 * A rule adjustment (dialogPolicyRule.xml): the action of one rule by its sid.
 * The model's `msg` and `source` are left out: the dialog has neither.
 */
export const adjustmentModel = defineModel({
  enabled: bool(),
  sid: text(),
  action: option(),
})
