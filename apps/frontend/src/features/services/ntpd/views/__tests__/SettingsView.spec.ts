import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import { isOpen, panelOf } from '@/tests/advancedPanels'
import SettingsView from '../SettingsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const flags = [
  'clientmode',
  'statsgraph',
  'logpeer',
  'logsys',
  'clockstats',
  'loopstats',
  'peerstats',
  'kod',
  'limited',
  'nomodify',
  'noquery',
  'noserve',
  'nopeer',
  'notrap',
]
const settings = (extra: object = {}) => ({
  ...Object.fromEntries(flags.map((flag) => [flag, '0'])),
  interface: { lan: { value: 'LAN', selected: 0 } },
  orphan: '',
  maxclock: '',
  leapsec: '',
  ...extra,
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/network-time/settings')
  const wrapper = mount(inShell(SettingsView), {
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

describe('SettingsView', () => {
  it('has the advanced cards closed at first', async () => {
    vi.mocked(getJson).mockResolvedValue({
      settings: { ntpd: { settings: settings({ custom_options: '' }) } },
    })
    const wrapper = await mountView()
    expect(wrapper.find('#ntpd-settings-orphan').exists()).toBe(true)
    for (const key of ['clockstats', 'kod', 'leapsec', 'custom_options']) {
      expect(isOpen(panelOf(wrapper.get(`#ntpd-settings-${key}`).element)), key).toBe(false)
    }
  })

  it('leaves out the custom options for who is not a full administrator', async () => {
    vi.mocked(getJson).mockResolvedValue({ settings: { ntpd: { settings: settings() } } })
    const wrapper = await mountView()
    expect(wrapper.find('#ntpd-settings-leapsec').exists()).toBe(true)
    expect(wrapper.find('#ntpd-settings-custom_options').exists()).toBe(false)
  })
})
