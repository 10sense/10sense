import { describe, expect, it } from 'vitest'
import type { ModelField, ModelValue } from '@/lib/model/wire'
import { isCustomized } from '../isCustomized'

const differs = (field: Omit<ModelField, 'key'>, value: ModelValue | undefined, initial?: string) =>
  isCustomized(
    { key: 'a', ...field },
    value === undefined ? {} : { a: value },
    initial === undefined ? {} : { a: initial }
  )

describe('isCustomized', () => {
  it.each<[string, Omit<ModelField, 'key'>, ModelValue | undefined, string | undefined, boolean]>([
    ['the default', { kind: 'number' }, '4', '4', false],
    ['another value', { kind: 'number' }, '5', '4', true],
    ['no known default', { kind: 'text' }, 'x', undefined, false],
    ['a check box at its default', { kind: 'check' }, true, '1', false],
    ['an inverted check box, on', { kind: 'check', inverted: true }, true, '0', false],
    ['an option for off', { kind: 'check', option: { on: 'y', off: 'n' } }, false, 'n', false],
    ['a list in another order', { kind: 'tags' }, ['b', 'a'], 'a,b', false],
    ['a list with one less', { kind: 'tags' }, ['a'], 'a,b', true],
    ['a list with a separator', { kind: 'tags', separator: '\n' }, ['b', 'a'], 'a\nb', false],
    ['text with commas in another order', { kind: 'text' }, 'b,a', 'a,b', true],
    ['a field the firewall lacks', { kind: 'text' }, undefined, 'a', false],
  ])('%s', (_, field, value, initial, expected) => {
    expect(differs(field, value, initial)).toBe(expected)
  })
})
