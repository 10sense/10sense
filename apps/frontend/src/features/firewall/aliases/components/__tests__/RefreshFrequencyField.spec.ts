import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import RefreshFrequencyField from '../RefreshFrequencyField.vue'

enableAutoUnmount(afterEach)

function mountField(value: string) {
  const wrapper = mount(RefreshFrequencyField, {
    props: {
      id: 'freq',
      label: 'Refresh frequency',
      modelValue: value,
      'onUpdate:modelValue': (next: string) => wrapper.setProps({ modelValue: next }),
    },
  })
  return wrapper
}

const inputs = (wrapper: ReturnType<typeof mountField>) => wrapper.findAll('input')

describe('RefreshFrequencyField', () => {
  it('shows days with a fraction as days and hours', () => {
    const wrapper = mountField('1.3333333333333333')
    const [days, hours] = inputs(wrapper)
    expect(days!.element.value).toBe('1')
    expect(hours!.element.value).toBe('8')
  })

  it('keeps days and hours as days with a fraction, and both empty as none', async () => {
    const wrapper = mountField('')
    const [days, hours] = inputs(wrapper)
    await days!.setValue('2')
    await hours!.setValue('12')
    expect(wrapper.props('modelValue')).toBe('2.5')
    await days!.setValue('')
    await hours!.setValue('')
    expect(wrapper.props('modelValue')).toBe('')
  })

  it('leaves what is not a number for the firewall to refuse', async () => {
    const wrapper = mountField('')
    await inputs(wrapper)[0]!.setValue('soon')
    expect(wrapper.props('modelValue')).toBe('soon')
  })

  it('marks both fields invalid with a message', async () => {
    const wrapper = mountField('')
    expect(wrapper.find('[aria-invalid]').exists()).toBe(false)
    await wrapper.setProps({ error: 'Not a number.' })
    expect(inputs(wrapper).map((input) => input.attributes('aria-invalid'))).toEqual([
      'true',
      'true',
    ])
  })
})
