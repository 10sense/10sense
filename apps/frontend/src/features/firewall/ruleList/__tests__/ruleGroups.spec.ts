import { describe, expect, it } from 'vitest'
import { bucketOf, groupRules, type GroupedRule } from '../ruleGroups'

const web = { id: 'c1', name: 'Web', color: 'ff0000' }
const mail = { id: 'c2', name: 'Mail', color: '' }
const rule = (rank: number, categories = [web].slice(0, 0), automatic = false) =>
  ({ rank, categories, automatic }) satisfies GroupedRule

describe('groupRules', () => {
  it('groups by bucket in order, and names the unknown ones as interface rules', () => {
    expect(bucketOf(1)).toBe('automatic')
    expect(bucketOf(6)).toBe('defunct')
    expect(bucketOf(2)).toBe('floating')
    expect(bucketOf(3)).toBe('group')
    expect(bucketOf(9)).toBe('interface')
    const rules = [rule(1, [], true), rule(4), rule(4), rule(6)]
    const { keyOf, groups } = groupRules(rules, false)
    const keys = rules.map((r) => keyOf.get(r)!)
    expect(keys[1]).toBe(keys[2])
    expect(new Set(keys).size).toBe(3)
    expect([...keys].sort()).toEqual(keys)
    expect([...groups.values()].map((g) => g.bucket)).toEqual(['automatic', 'interface', 'defunct'])
  })

  it('by category, groups each run of rules with the same categories, never reordering', () => {
    const rules = [
      rule(4, [web]),
      rule(4, [web]),
      rule(4),
      rule(4, [mail]),
      rule(4, [web]),
      rule(5, [web], true),
    ]
    const { keyOf, groups } = groupRules(rules, true)
    const keys = rules.map((r) => keyOf.get(r)!)
    expect(new Set(keys).size).toBe(5)
    expect([...keys].sort()).toEqual(keys)
    expect([...new Set(keys)].map((key) => groups.get(key)!.categories.map((c) => c.name))).toEqual(
      [['Web'], [], ['Mail'], ['Web'], []]
    )
  })

  it('keys a group by its rank and run, the same by category or not', () => {
    const rules = [rule(1, [], true), rule(1, [], true), rule(4, [web]), rule(4, [mail])]
    const byBucket = groupRules(rules, false).keyOf
    const byCategory = groupRules(rules, true).keyOf
    expect(rules.map((r) => byBucket.get(r))).toEqual([
      '1:000000',
      '1:000000',
      '4:000000',
      '4:000000',
    ])
    expect(rules.map((r) => byCategory.get(r))).toEqual([
      '1:000000',
      '1:000000',
      '4:000000',
      '4:000001',
    ])
  })

  it('keeps the keys when a rule comes or goes within its run or in another bucket', () => {
    const keys = (rules: GroupedRule[]) => [...groupRules(rules, true).groups.keys()]
    const before = [rule(4, [web]), rule(4, [mail]), rule(5, [], true), rule(6)]
    expect(keys([rule(2), ...before, rule(6)])).toEqual(['2:000000', ...keys(before)])
    expect(keys([before[0]!, rule(4, [web]), ...before.slice(1)])).toEqual(keys(before))
  })

  it('without categories, keeps a bucket in one group', () => {
    const rules = [rule(4, [web]), rule(4, [mail])]
    const { keyOf, groups } = groupRules(rules, false)
    expect(keyOf.get(rules[0]!)).toBe(keyOf.get(rules[1]!))
    expect([...groups.values()]).toEqual([{ bucket: 'interface', categories: [] }])
  })
})
