import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SettingsAdvancedSwitch from '../SettingsAdvancedSwitch.vue'

enableAutoUnmount(afterEach)

const mountSwitch = (modelValue = false) =>
  mount(SettingsAdvancedSwitch, { props: { id: 'x-advanced', modelValue } })

describe('SettingsAdvancedSwitch', () => {
  it('is the Advanced switch, and updates its model', async () => {
    const wrapper = mountSwitch()
    const input = wrapper.get('input#x-advanced')
    expect(input.attributes('role')).toBe('switch')
    expect(wrapper.text()).toContain('Advanced')
    await input.setValue(true)
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('takes no room: pinned to the end of the row below it', () => {
    const wrapper = mountSwitch()
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['position-relative', 'h-0']))
    const pinned = wrapper.element.firstElementChild!
    expect([...pinned.classList]).toEqual(
      expect.arrayContaining(['position-absolute', 'top-0', 'right-0'])
    )
    expect(pinned.querySelector('#x-advanced')).not.toBeNull()
  })
})
