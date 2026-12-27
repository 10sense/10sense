import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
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

  it('says that the connection is slow, until a health check sent after that is answered', async () => {
    const health = useHealthStore()
    const wrapper = mount(TopBarIdentity)
    health.isReachable = true
    vi.useFakeTimers({ now: 1000 })
    onTestFinished(() => void vi.useRealTimers())
    bus.emit('api:slow')
    await nextTick()
    expect(wrapper.text()).toContain('(slow connection)')
    expect(wrapper.get('.status-dot').classes()).toContain('text-warning')

    // Away is away, slow or not.
    health.isReachable = false
    await nextTick()
    expect(wrapper.text()).toContain('(disconnected)')

    // A check from before says nothing of the connection now.
    health.isReachable = true
    health.lastAnsweredSentAt = 900
    await nextTick()
    expect(wrapper.text()).toContain('(slow connection)')

    health.lastAnsweredSentAt = 1100
    await nextTick()
    expect(wrapper.text()).toContain('(connected)')
    expect(wrapper.get('.status-dot').classes()).toContain('text-success')
  })
})
