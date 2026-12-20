import { z } from 'zod'

// Firewall and NAT rules (FilterBaseController and the controllers on it):
// what their pages share. The spec types the rows' fields as strings; the
// fields of each kind of rule are its page's business.

/**
 * `search_rule`: every field as a string, an option field's label as
 * `%<field>`; `sort_order` (`<prio_group>.<sequence>`) where the rule is
 * evaluated, its first digit the rule's bucket (see `ruleBuckets`);
 * `category_colors` its categories, `#`-prefixed colour or ''. A rule the
 * firewall generates has a uuid without dashes (`automatic_lan`), as has a
 * legacy filter rule (`legacy`); their flags can be booleans. With
 * `show_all`, filter rules have their statistics.
 */
/** A flag as listed: '1' or '0', a boolean for a rule the firewall generates. */
const flag = z
  .union([z.string(), z.boolean()])
  .transform((value) => (typeof value === 'boolean' ? (value ? '1' : '0') : value))
  .optional()

export const RuleSearchSchema = z.looseObject({
  rows: z.array(
    z
      .looseObject({
        uuid: z.string(),
        enabled: flag,
        /** Destination NAT's flag, instead of `enabled`. */
        disabled: flag,
        log: flag,
        sequence: z.string().catch(''),
        sort_order: z.string().catch(''),
        prio_group: z.string().catch(''),
        legacy: z.boolean().optional(),
        evaluations: z.number().optional(),
        states: z.number().optional(),
        packets: z.number().optional(),
        bytes: z.number().optional(),
        category_colors: z
          .array(z.looseObject({ uuid: z.string(), name: z.string(), color: z.string().catch('') }))
          .catch([]),
      })
      .catchall(z.unknown())
  ),
})
export type RuleSearchRow = z.infer<typeof RuleSearchSchema>['rows'][number]

/** `toggle_rule`: the new state, "failed" for no such rule. */
export const RuleToggleSchema = z.looseObject({ result: z.string() })

/** `move_rule_before`, `toggle_rule_log`: "ok"; a refusal throws (HTTP 500 with a message). */
export const RuleStatusSchema = z.looseObject({ status: z.string() })

/**
 * `list_network_select_options` and `list_port_select_options`: what a rule's
 * network or port can be, by group (`single` names typing one in; `aliases`,
 * `networks` or `ports`): value to label. An empty group is an empty list.
 */
export const SelectorOptionsSchema = z.record(
  z.string(),
  z.looseObject({
    label: z.string().catch(''),
    items: z.union([z.record(z.string(), z.string()), z.array(z.never())]).optional(),
  })
)

/**
 * `filter/get_interface_list`: the views of the filter rules by kind
 * (`floating`, `groups`, `interfaces`, `any`), each a label and its items:
 * `__floating`, `__any`, or an interface's or group's key.
 */
export const RuleInterfaceListSchema = z.record(
  z.string(),
  z.looseObject({
    label: z.string().catch(''),
    items: z
      .array(z.looseObject({ value: z.string(), label: z.string(), type: z.string().catch('') }))
      .catch([]),
  })
)

/** `filter/flush_inspect_cache`: "ok". */
export const InspectFlushSchema = z.looseObject({ status: z.string() })
