import { describe, expect, it } from 'vitest'
import {
  OptionListSchema,
  optionsOf,
  rejection,
  selectedListOf,
  selectedOf,
  StatusResultSchema,
} from '@shared/zod/common.dto'

describe('rejection', () => {
  it('maps field messages and leaves the general error empty', () => {
    const result = { result: 'failed', validations: { 'route.network': 'Invalid network' } }
    expect(rejection(result, 'route', 'Not saved')).toEqual({
      validations: { network: 'Invalid network' },
      error: null,
    })
  })

  it('uses the fallback when there are no field messages', () => {
    expect(rejection({ result: 'failed' }, 'route', 'Not saved')).toEqual({
      validations: {},
      error: 'Not saved',
    })
    expect(rejection({ result: 'failed', validations: {} }, 'route', 'Not saved').error).toBe(
      'Not saved'
    )
  })
})

describe('StatusResultSchema', () => {
  it('parses a status response and rejects a missing status', () => {
    expect(StatusResultSchema.parse({ status: 'ok' }).status).toBe('ok')
    expect(StatusResultSchema.safeParse({}).success).toBe(false)
  })
})

describe('OptionListSchema', () => {
  const list = {
    '': { value: 'None', selected: 0 },
    a: { value: 'A', selected: 1 },
    b: { value: 'B', selected: 0 },
    c: { value: 'C', selected: true },
  }

  it('parses an option list', () => {
    expect(OptionListSchema.parse(list)).toEqual(list)
  })

  it("reads PHP's empty array as no options", () => {
    const empty = OptionListSchema.parse([])
    expect(optionsOf(empty)).toEqual([])
    expect(selectedListOf(empty)).toEqual([])
  })

  it('reads the array PHP sends for the keys 0, 1, ...', () => {
    const numbered = OptionListSchema.parse([
      { value: 'Off', selected: 0 },
      { value: 'On', selected: 1 },
    ])
    expect(optionsOf(numbered)).toEqual([
      { value: '0', label: 'Off' },
      { value: '1', label: 'On' },
    ])
    expect(selectedOf(numbered)).toBe('1')
  })

  it.each([['a string'], [null], [['a']], [{ a: 'b' }]])('rejects %j', (value) => {
    expect(OptionListSchema.safeParse(value).success).toBe(false)
  })

  it('lists the selected keys', () => {
    const parsed = OptionListSchema.parse(list)
    expect(selectedListOf(parsed)).toEqual(['a', 'c'])
    expect(selectedOf(parsed)).toBe('a,c')
  })

  it('has no selected keys when nothing, or "None", is selected', () => {
    expect(selectedListOf({ a: { value: 'A', selected: 0 } })).toEqual([])
    expect(selectedListOf({ '': { value: 'None', selected: 1 } })).toEqual([])
  })
})
