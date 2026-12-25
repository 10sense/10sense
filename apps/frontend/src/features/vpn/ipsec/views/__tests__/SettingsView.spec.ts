import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import SettingsView from '../SettingsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/vpn/ipsec/settings')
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

describe('IPsec SettingsView', () => {
  it('offers the generated swanctl.conf', async () => {
    vi.mocked(getJson).mockResolvedValue({ ipsec: { general: {}, charon: {} } })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('swanctl.conf')
    expect(wrapper.findAll('button').some((b) => b.text() === 'Download')).toBe(true)
  })
})
