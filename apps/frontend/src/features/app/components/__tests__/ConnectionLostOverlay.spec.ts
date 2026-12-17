import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { retryNow } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useConnectionStore } from '../../stores/connectionStore'
import ConnectionLostOverlay from '../ConnectionLostOverlay.vue'

vi.mock('@/lib/api', () => ({ retryNow: vi.fn() }))
vi.mock('@/lib/connection', () => ({ isFirewallReachable: vi.fn().mockResolvedValue(true) }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  vi.mocked(retryNow).mockReset()
  setActivePinia(createPinia())
  bus.all.clear()
})
afterEach(() => vi.useRealTimers())

describe('connectionStore', () => {
  it('follows the outage that the API client reports', async () => {
    const connection = useConnectionStore()
    await connection.check()
    expect(connection.state).toBe('online')

    bus.emit('api:unreachable', { cause: 'timeout' })
    expect(connection.outage).toEqual({ cause: 'timeout', attempt: 0, nextAt: null })
    expect(connection.state).toBe('offline')

    bus.emit('api:retrying', { attempt: 2, nextAt: 1_004_000 })
    expect(connection.outage).toEqual({ cause: 'timeout', attempt: 2, nextAt: 1_004_000 })

    bus.emit('api:restored')
    expect(connection.outage).toBeNull()
    expect(connection.state).toBe('online')
  })

  it('asks the API client to check now', () => {
    useConnectionStore().retryNow()
    expect(retryNow).toHaveBeenCalledOnce()
  })
})

describe('ConnectionLostOverlay', () => {
  function render() {
    useConnectionStore()
    return mount(
      {
        components: { ConnectionLostOverlay },
        template: '<div id="main-content"><ConnectionLostOverlay /></div>',
      },
      { attachTo: document.body, global: { stubs: { transition: false } } }
    )
  }

  it('shows nothing while the firewall answers', () => {
    const wrapper = render()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('says why, counts down to the next check, and checks on Retry now', async () => {
    const wrapper = render()
    bus.emit('api:unreachable', { cause: 'unreachable' })
    bus.emit('api:retrying', { attempt: 1, nextAt: 1_004_000 })
    await flushPromises()

    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('Firewall not reachable')
    expect(alert.text()).toContain('The firewall does not answer.')
    expect(wrapper.text()).toContain('Checking again in 4 seconds.')

    await vi.advanceTimersByTimeAsync(3000)
    expect(wrapper.text()).toContain('Checking again in 1 second.')

    await wrapper.get('button').trigger('click')
    expect(retryNow).toHaveBeenCalledOnce()
  })

  it('says that it checks while a check runs', async () => {
    const wrapper = render()
    bus.emit('api:unreachable', { cause: 'gateway' })
    bus.emit('api:retrying', { attempt: 1, nextAt: null })
    await flushPromises()
    expect(wrapper.text()).toContain('Checking whether the firewall answers')
  })

  it('goes when the firewall answers again', async () => {
    const wrapper = render()
    bus.emit('api:unreachable', { cause: 'offline' })
    await flushPromises()
    expect(wrapper.text()).toContain('This device has no network connection.')
    bus.emit('api:restored')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1000)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
