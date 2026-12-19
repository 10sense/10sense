import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import IpField from '../IpField.vue'
import { parseIp } from '../ipToken'

const rules = { subnets: true, ipv4: true, ipv6: true }

describe('parseIp', () => {
  it('adds a host prefix to bare addresses when subnets are on', () => {
    expect(parseIp('6.6.6.6', rules)).toEqual({ ok: true, value: '6.6.6.6/32' })
    expect(parseIp('2001:db8::1', rules)).toEqual({ ok: true, value: '2001:db8::1/128' })
    expect(parseIp('7.7.7.7/24', rules)).toEqual({ ok: true, value: '7.7.7.7/24' })
    expect(parseIp('6.6.6.6', { ...rules, subnets: false })).toEqual({
      ok: true,
      value: '6.6.6.6',
    })
  })

  it.each(['0.0.0.', '256.1.1.1', '01.2.3.4', '1.2.3.4/33', '1.2.3.4/', '::/129', 'a]:1', 'fe80:'])(
    'rejects %s',
    (text) => expect(parseIp(text, rules).ok).toBe(false)
  )

  it('accepts listed keywords', () => {
    const withKeyword = { ...rules, keywords: ['dynamic'] }
    expect(parseIp('dynamic', withKeyword)).toEqual({ ok: true, value: 'dynamic' })
    expect(parseIp('dynamic', rules).ok).toBe(false)
  })

  it('honours the family and subnet rules', () => {
    expect(parseIp('::1', { ...rules, ipv6: false }).ok).toBe(false)
    expect(parseIp('1.1.1.1', { ...rules, ipv4: false }).ok).toBe(false)
    expect(parseIp('1.1.1.0/24', { ...rules, subnets: false }).ok).toBe(false)
  })
})

function mountField(props: Record<string, unknown> = {}) {
  const wrapper = mount(IpField, {
    props: {
      id: 'ip',
      label: 'Address',
      modelValue: '',
      subnets: true,
      'onUpdate:modelValue': (v: string) => wrapper.setProps({ modelValue: v }),
      ...props,
    },
  })
  return wrapper
}

describe('IpField', () => {
  it('tokenizes valid text and keeps invalid text with a message', async () => {
    const wrapper = mountField({ multiple: true })
    const input = wrapper.get('input')

    await input.setValue('0.0.0.')
    expect(wrapper.text()).toContain('Invalid IP address')
    expect(wrapper.emitted('update:invalid')?.slice(-1)).toEqual([[true]])
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await input.setValue('6.6.6.6')
    await input.trigger('keydown', { key: 'Enter' })
    await input.setValue('7.7.7.7/24,')
    await flushPromises()
    expect(wrapper.props('modelValue')).toBe('6.6.6.6/32,7.7.7.7/24')
    expect(wrapper.emitted('update:invalid')?.slice(-1)).toEqual([[false]])
    expect(input.element.value).toBe('')

    await input.trigger('keydown', { key: 'Backspace' })
    expect(wrapper.props('modelValue')).toBe('6.6.6.6/32')
  })

  it('replaces the token when not multiple, committing on blur', async () => {
    const wrapper = mountField({ modelValue: '10.0.0.0/8' })
    await wrapper.get('input').setValue('10.1.0.0/16')
    await wrapper.get('input').trigger('blur')
    expect(wrapper.props('modelValue')).toBe('10.1.0.0/16')
  })

  it('suggests the "any" networks that are not entered yet', async () => {
    const wrapper = mountField({ multiple: true, modelValue: '0.0.0.0/0' })
    expect(wrapper.text()).toContain('Any IPv4')
    await wrapper.get('input').trigger('focus')
    const options = wrapper.findAll('[role="option"]')
    expect(options.map((o) => o.text())).toEqual(['Any IPv6'])
    await options[0]!.trigger('mousedown')
    expect(wrapper.props('modelValue')).toBe('0.0.0.0/0,::/0')
  })
})
