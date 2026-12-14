import { describe, expect, it } from 'vitest'
import { loadState } from '../useLoadState'

describe('loadState', () => {
  it('has placeholders until there is data, and dims it while loading again', () => {
    expect(loadState(true, false)).toBe('placeholder')
    expect(loadState(true, true)).toBe('reloading')
    expect(loadState(false, true)).toBe('ready')
    expect(loadState(false, false)).toBe('empty')
  })
})
