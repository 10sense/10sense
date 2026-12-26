import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, provide, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { tabLoadFailedKey } from '@/features/app/components/apiNotice'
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
  /** The state a component reads under a tab whose load `tabFailed`. */
  function stateUnderTab(tabFailed: boolean | null, failed?: boolean) {
    const Reader = defineComponent({
      setup: () => {
        const state = useLoadState(false, false, () => failed)
        return () => h('p', state.value)
      },
    })
    const Tab = defineComponent({
      setup: () => {
        if (tabFailed !== null)
          provide(
            tabLoadFailedKey,
            computed(() => tabFailed)
          )
        return () => h(Reader)
      },
    })
    return mount(Tab).text()
  }

  it('takes a failed load from the tab, unless the component is told itself', () => {
    expect(stateUnderTab(null)).toBe('empty')
    expect(stateUnderTab(true)).toBe('failed')
    expect(stateUnderTab(false)).toBe('empty')
    expect(stateUnderTab(true, false)).toBe('empty')
    expect(stateUnderTab(false, true)).toBe('failed')
    expect(stateUnderTab(null, true)).toBe('failed')
  })

  it('works outside a component', () => {
    const failed = ref(false)
    const state = useLoadState(false, false, failed)
    expect(state.value).toBe('empty')
    failed.value = true
    expect(state.value).toBe('failed')
  })
})
