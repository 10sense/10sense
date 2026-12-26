import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { useCaptivePortalVouchersStore } from '../../stores/vouchers'
import VouchersView from '../VouchersView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const voucher = {
  username: 'abc',
  validity: 3600,
  starttime: 0,
  endtime: 0,
  expirytime: 0,
  state: 'unused',
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation((async (path: string) =>
      path.includes('list_providers')
        ? ['server']
        : path.includes('list_voucher_groups')
          ? ['guests']
          : [voucher]) as never)
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const wrapper = mount(VouchersView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}
const alert = '.v-alert[role=alert]'

describe('VouchersView', () => {
  it('says once, in the frame, that nothing loaded, and loads it all on Retry', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountView()
    expect(wrapper.findAll(alert)).toHaveLength(1)
    await wrapper.getComponent(TableContainer).get(`${alert} button`).trigger('click')
    await flushPromises()
    expect(wrapper.find(alert).exists()).toBe(false)
    expect(wrapper.get('tbody').text()).toContain('abc')
  })

  it('keeps the vouchers when only the voucher servers did not load', async () => {
    const wrapper = await mountView()
    vi.mocked(getJson).mockRejectedValueOnce(new Error('network'))
    await useCaptivePortalVouchersStore().providers.load()
    await flushPromises()
    expect(wrapper.findAll(alert)).toHaveLength(1)
    expect(wrapper.getComponent(TableContainer).find(alert).exists()).toBe(false)
    expect(wrapper.get('tbody').text()).toContain('abc')
    expect(wrapper.get('table').isVisible()).toBe(true)
  })
})
