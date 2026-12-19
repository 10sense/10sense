import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import ServersView from '../ServersView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/network-time/servers')
  const wrapper = mount(inShell(ServersView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
})

describe('ServersView', () => {
  it('lists the servers with their options, each opening its drawer', async () => {
    vi.mocked(getJson).mockResolvedValue({
      rows: [
        { host: '0.opnsense.pool.ntp.org', prefer: '0', pool: '1', iburst: '1', noselect: '0' },
        { host: 'ntp.example.com', prefer: '1', pool: '0', iburst: '0', noselect: '1' },
      ],
    })
    const wrapper = await mountView()
    const rows = wrapper.findAll('tbody tr')
    expect(rows.map((row) => row.findAll('td').map((cell) => cell.text()))).toEqual([
      ['Yes', 'Yes', 'No'],
      ['No', 'No', 'Yes'],
    ])
    // A set flag shows a check mark; Yes/No is for screen readers.
    expect(
      rows.map((row) => row.findAll('td').map((cell) => cell.find('.v-icon').exists()))
    ).toEqual([
      [true, true, false],
      [false, false, true],
    ])
    // A noselect server is still polled, only never selected: its row is faded.
    expect(rows.map((row) => row.classes('text-medium-emphasis'))).toEqual([false, true])
    expect(rows.map((row) => row.find('th').text())).toEqual([
      '0.opnsense.pool.ntp.org',
      expect.stringMatching(/^ntp\.example\.com\s*Prefer$/),
    ])
    expect(
      wrapper.find('a[href="/services/network-time/servers/edit/0.opnsense.pool.ntp.org"]').exists()
    ).toBe(true)
    expect(wrapper.text()).toContain('Add server')
  })

  it('says NTP is disabled without servers', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('There are no time servers: NTP is disabled.')
    expect(wrapper.text()).toContain('three to five servers')
  })

  it('shows the API notice without the plugin, and no table', async () => {
    vi.mocked(getJson).mockRejectedValue(
      new AxiosError('404', undefined, undefined, undefined, {
        status: 404,
        statusText: '',
        headers: {},
        data: {},
        config: { headers: new AxiosHeaders() },
      })
    )
    const wrapper = await mountView()
    expect(wrapper.find('[role="note"]').exists()).toBe(true)
    expect(wrapper.find('table').exists()).toBe(false)
  })
})
