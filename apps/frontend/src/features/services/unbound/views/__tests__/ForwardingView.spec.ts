import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { useUnboundSettingsStore } from '../../stores/settings'
import ForwardingView from '../ForwardingView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

let nameserversFail: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  nameserversFail = true
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path !== '/unbound/settings/get_nameservers')
        return { unbound: { forwarding: { enabled: '0' } } }
      if (nameserversFail) throw httpError(500)
      return ['192.0.2.53']
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(ForwardingView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('says why in place of the system nameservers when they did not load', async () => {
  const wrapper = await open()
  const failed = [expect.stringContaining('Could not load the system nameservers.')]
  expect(shownErrors(wrapper)).toEqual(failed)

  const { nameservers } = useUnboundSettingsStore()
  nameserversFail = false
  await nameservers.load()
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual([])
  const list = wrapper.findAll('span').find((one) => one.text().includes('192.0.2.53'))!
  expect(list.isVisible()).toBe(true)

  // Also in place of what an earlier load left.
  nameserversFail = true
  await nameservers.load()
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual(failed)
  expect(list.isVisible()).toBe(false)
})
