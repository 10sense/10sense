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

  it('is neither empty nor waiting when no load runs and none has said whether there is data', () => {
    expect(loadState(true, null)).toBe('placeholder')
    expect(loadState(false, null)).toBe('unknown')
  })
})

describe('useLoadState', () => {
  it('follows its sources', () => {
    const loading = ref<boolean>()
    const hasData = ref<boolean | null>(null)
    const state = useLoadState(loading, hasData)
    expect(state.value).toBe('unknown')
    loading.value = true
    expect(state.value).toBe('placeholder')
    hasData.value = true
    loading.value = false
    expect(state.value).toBe('ready')
  })
})
