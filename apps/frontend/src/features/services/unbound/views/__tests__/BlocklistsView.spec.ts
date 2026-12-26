import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import { useUnboundServiceStore } from '../../stores/service'
import BlocklistsView from '../BlocklistsView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

enableAutoUnmount(afterEach)

const row = { uuid: 'b1', enabled: '1', type: 'ag', source_nets: '', description: 'Ads' }

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/unbound/blocklists')
  const wrapper = mount(inShell(BlocklistsView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const update = () =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Update'))!
const spins = () => update().querySelector('.v-spinner, [role=progressbar]') !== null

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue({ status: 'running' })
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [row] })
  vi.mocked(postJson).mockReset()
})

describe('BlocklistsView', () => {
  it('shows Update busy while its update runs', async () => {
    let finish!: (value: unknown) => void
    vi.mocked(postJson).mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    await mountView()
    expect(spins()).toBe(false)

    update().click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/unbound/service/dnsbl',
      {},
      undefined,
      expect.anything()
    )
    expect(spins()).toBe(true)
    finish({ status: 'OK' })
    await flushPromises()
    expect(spins()).toBe(false)
  })

  it('shows the same busy state when the pending-changes button applies', async () => {
    let finish!: (value: unknown) => void
    vi.mocked(postJson).mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    await mountView()
    // What Apply in the page's header does.
    void useUnboundServiceStore().blocklists.apply()
    await flushPromises()
    expect(update().disabled).toBe(true)
    expect(spins()).toBe(true)
    finish({ status: 'OK' })
    await flushPromises()
    expect(update().disabled).toBe(false)
    expect(postJson).toHaveBeenCalledOnce()
  })

  it('offers Test after a Retry that loads the list', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountView()
    const retry = wrapper.findAll('[role=alert] button').find((b) => b.text() === 'Retry')!
    await retry.trigger('click')
    await flushPromises()
    const test = wrapper.get('a[href="/services/unbound/blocklists/test"], .v-btn[href$="test"]')
    expect(test.classes()).not.toContain('v-btn--disabled')
  })
})
