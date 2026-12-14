import { z } from 'zod'
import { OptionListSchema, phpRecord } from '../common.dto'

// Intrusion detection (OPNsense\IDS\Api\*Controller). Custom actions have
// untyped responses: these follow the PHP and scripts/suricata.

const text = z.string()
/** Numbers in some answers, strings in others. */
const numberish = z.union([z.number(), z.string()])

/** A record of `search_user_rule`, `search_policy` or `search_policy_rule`. */
const SearchSchema = <T extends z.ZodType>(row: T) =>
  z.looseObject({ rows: z.array(row), total: z.number().optional() })

/** `service/query_alerts`: one page of alerts, newest first. `[]` when the query fails. */
export const AlertSchema = z.looseObject({
  timestamp: text,
  /** The alert's position in its log file, which `get_alert_info` takes. */
  filepos: z.number(),
  /** The rotated log's number, empty for the current one. */
  fileid: z.union([z.string(), z.number(), z.null()]).optional(),
  alert_sid: numberish,
  alert_action: text,
  alert: text,
  in_iface: text.optional(),
  proto: text.optional(),
  src_ip: text.optional(),
  src_port: numberish.optional(),
  dest_ip: text.optional(),
  dest_port: numberish.optional(),
  http: z.record(z.string(), z.unknown()).optional(),
  tls: z.record(z.string(), z.unknown()).optional(),
  payload_printable: z.string().nullable().optional(),
})
export type AlertRecord = z.infer<typeof AlertSchema>

export const AlertQuerySchema = z.union([
  z.looseObject({ rows: z.array(AlertSchema), total: z.number() }),
  z.array(z.unknown()).length(0),
])

/** `service/get_alert_info/{filepos}/{fileid}`: `[]` when it is gone. */
export const AlertInfoSchema = z.union([AlertSchema, z.array(z.unknown()).length(0)])

/** `service/get_alert_logs`: the current log first, then the rotated ones. */
export const AlertLogsSchema = z.array(
  z.looseObject({
    filename: text,
    /** "Y/m/d G:i", the firewall's local time. */
    modified: text,
    /** The rotated log's number; null or missing for the current one. */
    sequence: z.number().nullable().optional(),
  })
)

/** `settings/search_installed_rules`: `[]` when the rule cache cannot be queried. */
export const InstalledRuleSchema = z.looseObject({
  sid: z.number(),
  msg: text,
  source: text.nullable().optional(),
  /** "alert", "drop": the configured action, local changes applied. */
  action: text,
  enabled: z.union([z.boolean(), z.number(), z.string()]),
  classtype: text.nullable().optional(),
})
export const InstalledRulesSchema = z.union([
  z.looseObject({ rows: z.array(InstalledRuleSchema), total: z.number() }),
  z.array(z.unknown()).length(0),
])

/**
 * `settings/get_rule_info/{sid}`: the rule, its action as an OptionList, and
 * its metadata as text (empty values left out); `[]` when it is not installed.
 */
export const RuleInfoSchema = z.union([
  z.looseObject({
    sid: z.number(),
    msg: text.optional(),
    rev: numberish.optional(),
    action: OptionListSchema,
    enabled: z.union([z.boolean(), z.number(), z.string()]),
  }),
  z.array(z.unknown()).length(0),
])

/** `settings/list_rule_metadata`: the values of each metadata property; `[]` without rules. */
export const RuleMetadataSchema = phpRecord(z.array(z.string()))

/** `settings/list_rulesets`: every ruleset the firewall can download. */
export const RulesetsSchema = SearchSchema(
  z.looseObject({
    description: text,
    filename: text,
    documentation_url: text.nullable().optional(),
    /** "Y/m/d G:i", the firewall's local time; null when not downloaded. */
    modified_local: text.nullable(),
    enabled: text,
  })
)

/** `settings/toggle_ruleset`: the new state, "error" when a file is unknown. */
export const ToggleRulesetSchema = z.looseObject({ status: text })

/** `settings/get_rulesetproperties`: e.g. `abuse_ch.token`. */
export const RulesetPropertiesSchema = z.looseObject({
  properties: phpRecord(z.string()),
})

export const UserRulesSchema = SearchSchema(
  z.looseObject({
    uuid: text,
    enabled: text,
    action: text,
    description: text,
    source: text.optional(),
    destination: text.optional(),
  })
)

export const PoliciesSchema = SearchSchema(
  z.looseObject({
    uuid: text,
    enabled: text,
    prio: text,
    rulesets: text,
    action: text,
    new_action: text,
    description: text,
  })
)

export const AdjustmentsSchema = SearchSchema(
  z.looseObject({
    uuid: text,
    enabled: text,
    sid: text,
    action: text,
    msg: text.optional(),
  })
)

/** `toggle_user_rule`, `toggle_policy`, `toggle_policy_rule`: "Enabled", "Disabled" or "failed". */
export const ToggleResultSchema = z.looseObject({ result: text })
