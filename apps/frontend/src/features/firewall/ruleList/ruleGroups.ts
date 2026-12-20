import type { RuleCategory } from './ruleListSlices'

/**
 * The buckets of a rule list by rank, the first digit of a rule's `sort_order`
 * (its `prio_group`), in the order the firewall evaluates them, as upstream's
 * `ruleTypeMap` (filter_rule.volt, nat_rule.volt): generated rules before and
 * after the configured ones (floating, then group, then interface rules), and
 * the rules whose interface is gone, which the firewall skips.
 */
export const ruleBuckets = {
  0: 'automatic',
  1: 'automatic',
  2: 'floating',
  3: 'group',
  4: 'interface',
  5: 'automatic',
  6: 'defunct',
} as const
export type RuleBucket = (typeof ruleBuckets)[keyof typeof ruleBuckets]

/** What a group of a rule list needs to know about a rule. */
export interface GroupedRule {
  automatic: boolean
  /** The first digit of its `sort_order` (`ruleBuckets`). */
  rank: number
  categories: RuleCategory[]
}

/** A group's heading: its bucket, and the categories of the run it holds, if any. */
export interface RuleGroup {
  bucket: RuleBucket
  categories: RuleCategory[]
}

/** A rule's bucket by its rank; one the firewall does not name is with the interface rules. */
export const bucketOf = (rank: number): RuleBucket =>
  ruleBuckets[rank as keyof typeof ruleBuckets] ?? 'interface'

/**
 * Groups the rules in their order: by bucket, and, `byCategory`, by each run
 * of rules in a row with the same categories, as upstream's tree view. Grouping
 * never reorders: a category that comes back later is a group of its own.
 * Generated rules and rules without a category are not grouped by category.
 *
 * Returns each rule's group key, which sorts in the rules' order (a
 * `DataTable` sorts its groups by key), and the groups by key. A key is its
 * rank and which of the rank's runs it is, so it stays its group's: group the
 * whole list and show only some of its rules (a search, a filter), or add,
 * drop or move a rule within its run or in another bucket, and a group keeps
 * its key, and whether it is open (`DataTable` remembers that by key). A
 * bucket's first run has the same key by category or not.
 */
export function groupRules<Rule extends GroupedRule>(
  rules: readonly Rule[],
  byCategory: boolean
): { keyOf: Map<Rule, string>; groups: Map<string, RuleGroup> } {
  const keyOf = new Map<Rule, string>()
  const groups = new Map<string, RuleGroup>()
  let key = ''
  let last = ''
  /** The runs so far of each rank. */
  const runs = new Map<number, number>()
  for (const rule of rules) {
    const bucket = bucketOf(rule.rank)
    const names = byCategory && !rule.automatic ? rule.categories.map((c) => c.name).join(',') : ''
    const label = `${rule.rank}|${names}`
    if (label !== last) {
      const run = runs.get(rule.rank) ?? 0
      runs.set(rule.rank, run + 1)
      // Zero-padded, so that the keys sort as the rules come.
      key = `${rule.rank}:${String(run).padStart(6, '0')}`
    }
    last = label
    keyOf.set(rule, key)
    if (!groups.has(key)) groups.set(key, { bucket, categories: names ? rule.categories : [] })
  }
  return { keyOf, groups }
}
