import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import GpsStatusView from '../GpsStatusView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/network-time/gps-status')
  const wrapper = mount(inShell(GpsStatusView), {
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

describe('GpsStatusView', () => {
  it('lists the fix and links to the map', async () => {
    vi.mocked(getJson).mockResolvedValue({
      gps: {
        ok: true,
        lat: 52.37403,
        lat_deg: 52,
        lat_min: 22.4418,
        lat_dir: 'N',
        lon: 4.88969,
        lon_deg: 4,
        lon_min: 53.3814,
        lon_dir: 'E',
        sat: '8',
        gps_satview: '11',
      },
    })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('52.37403 (52° 22.44180N)')
    expect(wrapper.text()).toContain('in view 11, in use 8')
    expect(wrapper.find('[aria-label="Copy location"]').exists()).toBe(true)
    expect(wrapper.find('a[href="https://maps.google.com/?q=52.37403,4.88969"]').exists()).toBe(
      true
    )
  })

  it('says so when no GPS is connected', async () => {
    vi.mocked(getJson).mockResolvedValue({ gps: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No GPS is connected')
    expect(wrapper.find('[aria-label="Copy location"]').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
