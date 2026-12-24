import { describe, expect, it } from 'vitest'
import type { ModelField, ModelValue } from '@/lib/modelForm'
import { countCustomized } from '../countCustomized'

const count = (field: Omit<ModelField, 'key'>, value: ModelValue | undefined, initial?: string) =>
  countCustomized(
    [{ key: 'a', ...field }],
    value === undefined ? {} : { a: value },
    initial === undefined ? {} : { a: initial }
  )

describe('countCustomized', () => {
  it.each<[string, Omit<ModelField, 'key'>, ModelValue | undefined, string | undefined, number]>([
    ['the default', { kind: 'number' }, '4', '4', 0],
    ['another value', { kind: 'number' }, '5', '4', 1],
    ['no default, empty', { kind: 'text' }, '', undefined, 0],
    ['no default, filled in', { kind: 'text' }, 'x', undefined, 1],
    ['a check box at its default', { kind: 'check' }, true, '1', 0],
    ['a check box without a default, off', { kind: 'check' }, false, undefined, 0],
    ['an inverted check box, on', { kind: 'check', inverted: true }, true, '0', 0],
    ['an option for off', { kind: 'check', option: { on: 'y', off: 'n' } }, false, undefined, 0],
    ['a list in another order', { kind: 'tags' }, ['b', 'a'], 'a,b', 0],
    ['a list with one less', { kind: 'tags' }, ['a'], 'a,b', 1],
    ['a list with a separator', { kind: 'tags', separator: '\n' }, ['b', 'a'], 'a\nb', 0],
    ['text with commas in another order', { kind: 'text' }, 'b,a', 'a,b', 1],
    ['a field the firewall lacks', { kind: 'text' }, undefined, 'a', 0],
  ])('%s', (_, field, value, initial, expected) => {
    expect(count(field, value, initial)).toBe(expected)
  })
})
