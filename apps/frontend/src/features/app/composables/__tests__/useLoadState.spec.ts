import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { loadState, useLoadState } from '../useLoadState'

describe('loadState', () => {
  it('has placeholders until there is data, and dims it while loading again', () => {
    expect(loadState(true, false)).toBe('placeholder')
    expect(loadState(true, true)).toBe('reloading')
    expect(loadState(false, true)).toBe('ready')
    expect(loadState(false, false)).toBe('empty')
  })

  it('is failed with or without data from before, also while the next attempt runs', () => {
    expect(loadState(false, false, true)).toBe('failed')
    expect(loadState(false, true, true)).toBe('failed')
    // No flicker on a tab that is polled.
    expect(loadState(true, false, true)).toBe('failed')
    expect(loadState(true, true, true)).toBe('failed')
  })
})

describe('useLoadState', () => {
  it('follows what it is given', () => {
    const failed = ref(false)
    const state = useLoadState(false, false, failed)
    expect(state.value).toBe('empty')
    failed.value = true
    expect(state.value).toBe('failed')
  })
})
