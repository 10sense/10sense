import { z } from 'zod'

// Firewall and NAT rules (FilterBaseController and the controllers on it):
// what their pages share. The spec types the rows' fields as strings; the
// fields of each kind of rule are its page's business.

/**
 * `search_rule`: every field as a string, an option field's label as
 * `%<field>`; `prio_group` the rule's bucket (see `rulePriorities`),
 * `category_colors` its categories, `#`-prefixed colour or ''. A rule the
 * firewall generates has a uuid without dashes (`automatic_lan`).
 */
export const RuleSearchSchema = z.looseObject({
  rows: z.array(
    z
      .looseObject({
        uuid: z.string(),
        enabled: z.string().optional(),
        /** Destination NAT's flag, instead of `enabled`. */
        disabled: z.string().optional(),
        log: z.string().optional(),
        sequence: z.string().catch(''),
        prio_group: z.string().catch(''),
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
