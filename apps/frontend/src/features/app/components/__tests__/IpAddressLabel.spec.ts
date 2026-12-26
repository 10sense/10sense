import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import { useSessionStore } from '@/store/sessionStore'
import type { AddressContext } from '../../addressContext'
import IpAddressLabel from '../IpAddressLabel.vue'

const copyText = vi.hoisted(() =>
  vi.fn(async () => ({ copied: true, message: { key: 'app.clipboard.copied' } }))
)
vi.mock('@/lib/clipboard', () => ({ copyText }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

const host = (ip: string, mac: string, last_seen = '2026-12-25T10:00:00Z') => ({
  interface_name: 'LAN',
  ether_address: mac,
  ip_address: ip,
  organization_name: 'Acme',
  first_seen: '',
  last_seen,
})

function show(props: { address: string; port?: string; context?: AddressContext }) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:all(.*)*', component: { template: '<i />' } }],
  })
  return mount(IpAddressLabel, {
    props: { context: { name: 'address' }, ...props },
    global: { plugins: [router] },
    attachTo: document.body,
  })
}
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]')

async function open(props: Parameters<typeof show>[0]) {
  const wrapper = show(props)
  await wrapper.get('button').trigger('click')
  await flushPromises()
  return wrapper
}

describe('IpAddressLabel', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    copyText.mockClear()
    vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok', matches: [] })
    vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
  })

  it.each([
    [{ address: '192.0.2.1' }, '192.0.2.1'],
    [{ address: '2001:db8::/64' }, '2001:db8::/64'],
    [{ address: '192.0.2.1', port: '443' }, '192.0.2.1:443'],
    [{ address: '2001:db8::1', port: '443' }, '2001:db8::1:[443]'],
    [{ address: '192.0.2.1', port: '' }, '192.0.2.1'],
  ])('shows %o as %s, which its card copies', async (props, text) => {
    const wrapper = await open(props)
    expect(wrapper.get('code').text()).toBe(text)
    panel()!.querySelector('button')!.click()
    await flushPromises()
    expect(copyText).toHaveBeenCalledExactlyOnceWith(text)
  })

  it('asks the firewall nothing until it is clicked', async () => {
    const wrapper = show({ address: '192.0.2.1' })
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
    expect(postSearch).not.toHaveBeenCalled()
    await wrapper.get('button').trigger('click')
    expect(postJson).toHaveBeenCalledOnce()
    expect(postSearch).toHaveBeenCalledOnce()
  })

  it('shows what the screen knows, the device and the aliases', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', matches: ['servers'] })
    vi.mocked(postSearch).mockResolvedValue({
      rows: [host('10.0.0.20', 'aa:aa:aa:aa:aa:aa'), host('10.0.0.2', 'bb:bb:bb:bb:bb:bb')],
    })
    await open({ address: '10.0.0.2', context: { name: 'address', hostname: 'printer' } })
    const text = panel()!.textContent
    expect(text).toContain('printer')
    expect(text).toContain('bb:bb:bb:bb:bb:bb')
    expect(text).not.toContain('aa:aa:aa:aa:aa:aa')
    expect(panel()!.querySelector('time')!.dateTime).toBe('2026-12-25T10:00:00.000Z')
    expect(panel()!.querySelector('a')!.getAttribute('href')).toBe(
      '/firewall/diagnostics/aliases?table=servers'
    )
  })

  it('does not repeat what the screen knows, but shows another MAC address', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        host('10.0.0.2', 'bb:bb:bb:bb:bb:bb', new Date().toISOString()),
        host('10.0.0.2', 'cc:cc:cc:cc:cc:cc', new Date().toISOString()),
      ],
    })
    await open({ address: '10.0.0.2', context: { name: 'address', mac: 'bb:bb:bb:bb:bb:bb' } })
    const text = panel()!.textContent
    expect(text.split('bb:bb:bb:bb:bb:bb')).toHaveLength(2)
    expect(text).toContain('cc:cc:cc:cc:cc:cc')
  })

  it('leaves out devices of long ago, unless there is no other', async () => {
    const old = '2026-03-25T18:37:13Z'
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        host('10.0.0.2', 'bb:bb:bb:bb:bb:bb', old),
        host('10.0.0.2', 'cc:cc:cc:cc:cc:cc', old),
      ],
    })
    await open({ address: '10.0.0.2' })
    expect(panel()!.textContent).toContain('bb:bb:bb:bb:bb:bb')
    expect(panel()!.textContent).not.toContain('cc:cc:cc:cc:cc:cc')
  })

  it('goes on Escape and gives the focus back', async () => {
    const wrapper = await open({ address: '10.0.0.2' })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await vi.waitFor(() => expect(panel()).toBeNull())
    expect(document.activeElement).toBe(wrapper.get('button').element)
  })

  it('copies the hostname and the MAC address', async () => {
    await open({
      address: '10.0.0.2',
      context: { name: 'address', hostname: 'printer', mac: 'bb:bb:bb:bb:bb:bb' },
    })
    const [, hostname, mac] = panel()!.querySelectorAll('button')
    hostname!.click()
    mac!.click()
    await flushPromises()
    expect(copyText.mock.calls).toEqual([['printer'], ['bb:bb:bb:bb:bb:bb']])
  })

  it('looks up nothing for a network', async () => {
    await open({ address: '10.0.0.0/24' })
    expect(panel()!.textContent).not.toContain('Device on the local network')
    expect(postJson).not.toHaveBeenCalled()
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('leaves out a lookup that fails and shows the other', async () => {
    vi.mocked(postJson).mockRejectedValue(new Error('timeout'))
    vi.mocked(postSearch).mockResolvedValue({ rows: [host('10.0.0.2', 'bb:bb:bb:bb:bb:bb')] })
    await open({ address: '10.0.0.2' })
    expect(panel()!.textContent).not.toContain('Aliases that contain it')
    expect(panel()!.textContent).not.toContain('Could not')
    expect(panel()!.textContent).toContain('bb:bb:bb:bb:bb:bb')
  })

  it('does not ask for what the user may not see', async () => {
    useSessionStore().can = (url) => !url.includes('alias_util')
    await open({ address: '10.0.0.2' })
    expect(postJson).not.toHaveBeenCalled()
    expect(postSearch).toHaveBeenCalledOnce()
  })

  it('drops a late answer about the last address', async () => {
    let answer: (body: unknown) => void = () => {}
    vi.mocked(postSearch).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const wrapper = await open({ address: '10.0.0.2' })
    await wrapper.setProps({ address: '10.0.0.3' })
    answer({ rows: [host('10.0.0.2', 'bb:bb:bb:bb:bb:bb')] })
    await flushPromises()
    expect(panel()!.textContent).not.toContain('bb:bb:bb:bb:bb:bb')
  })
})
