import { describe, expect, it } from 'vitest'
import { bucketOf, groupRules, type GroupedRule } from '../ruleGroups'

const web = { id: 'c1', name: 'Web', color: 'ff0000' }
const mail = { id: 'c2', name: 'Mail', color: '' }
const rule = (priority: number, categories = [web].slice(0, 0), automatic = false) =>
  ({ priority, categories, automatic }) satisfies GroupedRule

describe('groupRules', () => {
  it('groups by bucket in order, and names the unknown ones as configured rules', () => {
    expect(bucketOf(100000)).toBe('automatic')
    expect(bucketOf(600000)).toBe('defunct')
    expect(bucketOf(123)).toBe('interface')
    const rules = [rule(100000, [], true), rule(400000), rule(400000), rule(600000)]
    const { keyOf, groups } = groupRules(rules, false)
    const keys = rules.map((r) => keyOf.get(r)!)
    expect(keys[1]).toBe(keys[2])
    expect(new Set(keys).size).toBe(3)
    expect([...keys].sort()).toEqual(keys)
    expect([...groups.values()].map((g) => g.bucket)).toEqual(['automatic', 'interface', 'defunct'])
  })

  it('by category, groups each run of rules with the same categories, never reordering', () => {
    const rules = [
      rule(400000, [web]),
      rule(400000, [web]),
      rule(400000),
      rule(400000, [mail]),
      rule(400000, [web]),
      rule(500000, [web], true),
    ]
    const { keyOf, groups } = groupRules(rules, true)
    const keys = rules.map((r) => keyOf.get(r)!)
    expect(new Set(keys).size).toBe(5)
    expect([...keys].sort()).toEqual(keys)
    expect([...new Set(keys)].map((key) => groups.get(key)!.categories.map((c) => c.name))).toEqual(
      [['Web'], [], ['Mail'], ['Web'], []]
    )
  })

  it('without categories, keeps a bucket in one group', () => {
    const rules = [rule(400000, [web]), rule(400000, [mail])]
    const { keyOf, groups } = groupRules(rules, false)
    expect(keyOf.get(rules[0]!)).toBe(keyOf.get(rules[1]!))
    expect([...groups.values()]).toEqual([{ bucket: 'interface', categories: [] }])
  })
})
