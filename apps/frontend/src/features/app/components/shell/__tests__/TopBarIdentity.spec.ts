import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useHealthStore } from '../../../stores/healthStore'
import TopBarIdentity from '../TopBarIdentity.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), recheck: vi.fn() }))

beforeEach(() => setActivePinia(createPinia()))

describe('TopBarIdentity', () => {
  it('names the browser host and shows whether the health check reaches the firewall', async () => {
    const health = useHealthStore()
    const wrapper = mount(TopBarIdentity)
    expect(wrapper.text()).toContain(window.location.hostname)
    expect(wrapper.text()).toContain('(checking connection)')

    health.isReachable = true
    await nextTick()
    expect(wrapper.text()).toContain('(connected)')

    health.isReachable = false
    await nextTick()
    expect(wrapper.text()).toContain('(disconnected)')
    expect(wrapper.get('.status-dot').classes()).toContain('text-error')
  })
})
