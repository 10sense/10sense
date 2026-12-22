import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import AdvancedSwitch from '../AdvancedSwitch.vue'

enableAutoUnmount(afterEach)

const mountSwitch = (props: { pinned?: boolean } = {}) =>
  mount(AdvancedSwitch, { props: { id: 'x-advanced', modelValue: false, ...props } })

describe('AdvancedSwitch', () => {
  it.each([false, true])(
    'is the Advanced switch, and updates its model (pinned: %s)',
    async (pinned) => {
      const wrapper = mountSwitch({ pinned })
      const input = wrapper.get('input#x-advanced')
      expect(input.attributes('role')).toBe('switch')
      expect(wrapper.text()).toContain('Advanced')
      await input.setValue(true)
      expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    }
  )

  it('is a row of its own by default', () => {
    expect(mountSwitch().classes()).not.toContain('h-0')
  })

  it('pinned, takes no room: pinned to the end of the row below it', () => {
    const wrapper = mountSwitch({ pinned: true })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['position-relative', 'h-0']))
    const pinned = wrapper.element.firstElementChild!
    expect([...pinned.classList]).toEqual(
      expect.arrayContaining(['position-absolute', 'top-0', 'right-0'])
    )
    expect(pinned.querySelector('#x-advanced')).not.toBeNull()
  })
})
