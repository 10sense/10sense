import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import StatusView from '../StatusView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

const peers = {
  rows: [
    {
      status: '*',
      server: '162.159.200.1',
      refid: '10.55.8.4',
      stratum: '3',
      type: 'u',
      offset: '0.412',
    },
    {
      status: '-',
      server: '45.87.78.35',
      refid: '193.79.237.14',
      stratum: '2',
      type: 'u',
      offset: '4.903',
    },
  ],
}
const meta = {
  key: { server: 'The remote NTP server' },
  symbols: {
    status: {
      '*': { descr: 'The current system peer', status: 'Active Peer' },
      '-': { descr: 'Out of sync', status: 'Outlier' },
    },
    connection_type: {},
  },
}

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/network-time/status')
  const wrapper = mount(inShell(StatusView), {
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

describe('StatusView', () => {
  it('lists a row per peer with its status named', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? meta : peers
    )
    const wrapper = await mountView()
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('162.159.200.1')
    expect(rows[0]!.text()).toContain('Active Peer')
    expect(rows[1]!.text()).toContain('Outlier')
    expect(wrapper.find('th[title="The remote NTP server"]').exists()).toBe(true)
  })

  it('says so when ntpd has no peers', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? meta : { rows: [] }
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('ntpd has no time servers to report.')
  })
})
