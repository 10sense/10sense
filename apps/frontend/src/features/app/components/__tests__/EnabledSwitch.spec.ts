import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import EnabledSwitch from '../record/EnabledSwitch.vue'

enableAutoUnmount(afterEach)

const mountSwitch = (props: { error?: string } = {}) =>
  mount(EnabledSwitch, { props: { id: 'x-enabled', label: 'Enabled', modelValue: true, ...props } })

describe('EnabledSwitch', () => {
  it('is a labelled switch that updates its model', async () => {
    const wrapper = mountSwitch()
    const input = wrapper.get('input#x-enabled')
    expect(input.attributes('role')).toBe('switch')
    expect(wrapper.text()).toContain('Enabled')
    await input.setValue(false)
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('shows its error as a toast, one per switch', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    afterEach(() => bus.off('notify', notify))
    const wrapper = mountSwitch()
    await wrapper.setProps({ error: 'Not allowed.' })
    expect(notify).toHaveBeenCalledWith({
      severity: 'danger',
      message: text('Not allowed.'),
      id: 'x-enabled',
    })
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true')
    await wrapper.setProps({ error: undefined })
    expect(notify).toHaveBeenCalledTimes(1)
  })
})
