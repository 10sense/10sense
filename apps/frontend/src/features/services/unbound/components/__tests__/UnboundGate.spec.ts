import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  ...api,
}))

import UnboundGate from '../UnboundGate.vue'

enableAutoUnmount(afterEach)
beforeEach(() => void vi.resetAllMocks())

const NOTICE = 'Unbound DNS is disabled'

async function mountGate() {
  const wrapper = mount(UnboundGate, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return wrapper
}

describe('UnboundGate', () => {
  it('says when Unbound is disabled, and only then', async () => {
    api.getJson.mockResolvedValueOnce({ status: 'disabled' })
    const wrapper = await mountGate()
    expect(wrapper.text()).toContain(NOTICE)
    wrapper.unmount()
    api.getJson.mockResolvedValueOnce({ status: 'running' })
    expect((await mountGate()).text()).toBe('')
  })

  it('does not trust a "disabled" from before a failed read', async () => {
    api.getJson.mockResolvedValueOnce({ status: 'disabled' })
    const first = await mountGate()
    expect(first.text()).toContain(NOTICE)
    first.unmount()
    // The next tab has a gate of its own, on the same store.
    api.getJson.mockRejectedValueOnce(new Error('down'))
    expect((await mountGate()).text()).toBe('')
  })
})
