import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { shownErrors } from '@/tests/shownErrors'
import { inShell } from '@/tests/reconfigureShell'
import ClientExportView from '../ClientExportView.vue'
import { useOpenvpnClientExportStore } from '../../stores/clientExport'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const presets = {
  mode: '',
  template: null,
  random_local_port: '1',
  validate_server_cn: '1',
  cryptoapi: null,
  auth_nocache: null,
  static_challenge: null,
  plain_config: null,
}
const answers: Record<string, unknown> = {
  '/openvpn/export/providers': {
    rw: {
      ...presets,
      name: 'Road warriors udp:1194',
      vpnid: 'rw',
      hostname: null,
      local_port: '1194',
    },
    site: {
      ...presets,
      name: 'Site tcp:1195',
      vpnid: 'site',
      hostname: 'site.example.com',
      local_port: '1195',
      template: 'PlainOpenVPN',
    },
  },
  '/openvpn/export/templates': {
    ArchiveOpenVPN: { name: 'Archive', supportedOptions: ['p12_password', 'cryptoapi'] },
    PlainOpenVPN: { name: 'File Only', supportedOptions: ['cryptoapi'] },
  },
}
const accounts: Record<string, unknown> = {
  rw: {
    '': { description: '(none) Exclude certificate from export', users: [] },
    grace: { description: 'grace cert', users: ['grace.staff'] },
    laptop: { description: 'laptop cert', users: [] },
  },
  site: { '': { description: '(none) Exclude certificate from export', users: [] } },
}

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/vpn/openvpn/export')
  const wrapper = mount(inShell(ClientExportView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const noMatch = 'No certificate matches'
const downloads = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper.findAll('button[aria-label^="Download"]')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson).mockImplementation((path, params) =>
    Promise.resolve(
      path === '/openvpn/export/accounts/{vpnid}' ? accounts[String(params?.vpnid)] : answers[path]
    )
  )
})

describe('OpenVPN ClientExportView', () => {
  it('has placeholder rows, and no Refresh, until the servers are known', async () => {
    vi.mocked(getJson).mockImplementation(() => new Promise(() => {}))
    const wrapper = await mountView()
    expect(wrapper.find('table .v-skeleton-loader').exists()).toBe(true)
    expect(wrapper.find('button[aria-label*="Refresh"]').exists()).toBe(false)
  })

  it.each([
    [500, 'The firewall reported an error (HTTP 500).'],
    [403, 'The API key lacks the privilege for this action.'],
  ])('says in place of the accounts why they did not load (%i)', async (status, why) => {
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/openvpn/export/accounts/{vpnid}'
        ? Promise.reject(httpError(status))
        : Promise.resolve(answers[path])
    )
    const wrapper = await mountView()
    expect(shownErrors(wrapper)).toEqual([expect.stringContaining(why)])
    expect(wrapper.get('table').isVisible()).toBe(false)
    expect(wrapper.find('button[aria-label*="Refresh"]').isVisible()).toBe(true)
    // Nothing was searched.
    expect(wrapper.text()).not.toContain(noMatch)
  })

  it('says that no certificate matches the search', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain(noMatch)
    await wrapper.find('input[type=search]').setValue('nobody')
    await flushPromises()
    expect(wrapper.text()).toContain(noMatch)
  })

  it('lists the first server’s certificates, each with its download', async () => {
    const wrapper = await mountView()
    expect(getJson).toHaveBeenCalledWith('/openvpn/export/accounts/{vpnid}', { vpnid: 'rw' })
    const rows = wrapper.findAll('tbody tr').map((row) => row.text())
    expect(rows[0]).toContain('No certificate (user name and password only)')
    expect(rows[1]).toContain('grace.staff')
    expect(downloads(wrapper)).toHaveLength(3)
  })

  it('keeps downloads off until the hostname is filled in', async () => {
    const wrapper = await mountView()
    expect(downloads(wrapper).every((button) => button.attributes('disabled') !== undefined)).toBe(
      true
    )
    const host = wrapper.find('#openvpn-export-hostname')
    await host.setValue('vpn.example.com')
    await host.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(downloads(wrapper)[0]!.attributes('disabled')).toBeUndefined()
  })

  it('shows the password only for export types that take it', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('#openvpn-export-p12_password').exists()).toBe(true)
    expect(wrapper.find('#openvpn-export-random_local_port').exists()).toBe(false)
    await wrapper.find('#openvpn-export-cryptoapi').setValue(true)
    expect(wrapper.find('#openvpn-export-p12_password').exists()).toBe(false)
  })

  it('brings another server’s presets and certificates', async () => {
    const wrapper = await mountView()
    const store = useOpenvpnClientExportStore()
    expect(store.servers.map((server) => server.id)).toEqual(['rw', 'site'])
    // As the select does on a choice.
    wrapper.findComponent({ name: 'ModelFields' }).vm.$emit('update', 'server', 'site')
    await flushPromises()
    expect(getJson).toHaveBeenCalledWith('/openvpn/export/accounts/{vpnid}', { vpnid: 'site' })
    expect(wrapper.text()).toContain('site.example.com')
    expect(wrapper.find('#openvpn-export-p12_password').exists()).toBe(false)
    expect(downloads(wrapper)).toHaveLength(1)
  })

  it('offers no certificate of the previous server while the next one’s load', async () => {
    const wrapper = await mountView()
    expect(downloads(wrapper)).toHaveLength(3)
    let answer: (value: unknown) => void = () => {}
    vi.mocked(getJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    wrapper.findComponent({ name: 'ModelFields' }).vm.$emit('update', 'server', 'site')
    await flushPromises()
    expect(wrapper.text()).not.toContain('grace cert')
    expect(downloads(wrapper)).toHaveLength(0)
    answer(accounts.site)
    await flushPromises()
    expect(downloads(wrapper)).toHaveLength(1)
  })

  it('takes another server’s presets as unchanged, not as edits', async () => {
    const { rw, site } = answers['/openvpn/export/providers'] as Record<string, unknown>
    // The first server has a hostname, the next one none.
    answers['/openvpn/export/providers'] = { site, rw }
    try {
      const wrapper = await mountView()
      wrapper.findComponent({ name: 'ModelFields' }).vm.$emit('update', 'server', 'rw')
      await flushPromises()
      expect(wrapper.text()).not.toContain('Enter a value.')
    } finally {
      answers['/openvpn/export/providers'] = { rw, site }
    }
  })

  it('drops the firewall’s messages of an earlier visit', async () => {
    const first = await mountView()
    useOpenvpnClientExportStore().validations = { hostname: 'A value is required.' }
    first.unmount()
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('A value is required.')
  })

  it('says so when no server can be exported', async () => {
    const providers = answers['/openvpn/export/providers']
    answers['/openvpn/export/providers'] = []
    try {
      const wrapper = await mountView()
      expect(wrapper.text()).toContain('No OpenVPN server to export for')
      expect(wrapper.find('#openvpn-export-server').exists()).toBe(false)
    } finally {
      answers['/openvpn/export/providers'] = providers
    }
  })
})
