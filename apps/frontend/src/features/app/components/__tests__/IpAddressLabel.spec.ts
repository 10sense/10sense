import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import IpAddressLabel from '../IpAddressLabel.vue'

const copyText = vi.hoisted(() =>
  vi.fn(async () => ({ copied: true, message: { key: 'app.clipboard.copied' } }))
)
vi.mock('@/lib/clipboard', () => ({ copyText }))

describe('IpAddressLabel', () => {
  beforeEach(() => copyText.mockClear())

  it.each([
    [{ address: '192.0.2.1' }, '192.0.2.1'],
    [{ address: '2001:db8::/64' }, '2001:db8::/64'],
    [{ address: '192.0.2.1', port: '443' }, '192.0.2.1:443'],
    [{ address: '2001:db8::1', port: '443' }, '2001:db8::1:[443]'],
    [{ address: '192.0.2.1', port: '' }, '192.0.2.1'],
  ])('shows and copies %o as %s', async (props, text) => {
    const wrapper = mount(IpAddressLabel, { props: { ...props, context: { name: 'address' } } })
    expect(wrapper.get('code').text()).toBe(text)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenCalledExactlyOnceWith(text)
  })
})
