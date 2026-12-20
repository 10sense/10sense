import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError } from 'axios'
import { getJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useHealthStore } from '../../stores/healthStore'
import { useUpdateAvailabilityStore } from '../../stores/updateAvailabilityStore'
import { useUpdateAvailability } from '../useUpdateAvailability'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const MINUTES_15 = 15 * 60_000

let visibility: DocumentVisibilityState = 'visible'

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

const Host = defineComponent({
  setup() {
    useUpdateAvailability()
    return () => null
  },
})

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  bus.all.clear()
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.spyOn(useUpdateAvailabilityStore(), 'poll').mockResolvedValue()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useUpdateAvailability', () => {
  it('reads at once, then every 15 minutes, until its component goes', async () => {
    const store = useUpdateAvailabilityStore()
    const wrapper = mount(Host)
    expect(store.poll).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(MINUTES_15 - 1)
    expect(store.poll).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(store.poll).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    bus.emit('instance:up')
    await vi.advanceTimersByTimeAsync(2 * MINUTES_15)
    expect(store.poll).toHaveBeenCalledTimes(2)
  })

  it('pauses while the tab is hidden, and reads at once when it is shown', async () => {
    const store = useUpdateAvailabilityStore()
    mount(Host)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(2 * MINUTES_15)
    expect(store.poll).toHaveBeenCalledOnce()

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['unreachable', { isReachable: false }],
    ['booting', { isSystemBooted: false }],
  ])('pauses while the firewall is %s, and reads at once when it is back', async (_, away) => {
    const store = useUpdateAvailabilityStore()
    const health = useHealthStore()
    health.$patch(away)
    mount(Host)
    await vi.advanceTimersByTimeAsync(2 * MINUTES_15)
    expect(store.poll).not.toHaveBeenCalled()

    health.$patch({ isReachable: true, isSystemBooted: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledOnce()
  })

  it('pauses during a reboot, and reads once when the firewall is up again', async () => {
    // The health store itself, polled by hand, on a firewall that goes down and comes back.
    let up = true
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (!up) throw new AxiosError('Network Error', AxiosError.ERR_NETWORK)
      if (path === '/diagnostics/system/system_time') return {}
      if (path === '/core/system/status') {
        return { metadata: { system: { status: 'OK', message: '', title: 'System' } } }
      }
      throw new Error(`unexpected ${path}`)
    })
    const store = useUpdateAvailabilityStore()
    const health = useHealthStore()
    const instanceUp = vi.fn()
    bus.on('instance:up', instanceUp)
    mount(Host)
    bus.emit('instance:reboot')
    up = false
    await health.poll()
    await vi.advanceTimersByTimeAsync(2 * MINUTES_15)
    expect(store.poll).toHaveBeenCalledOnce()

    up = true
    await health.poll()
    expect(instanceUp).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledTimes(2)
  })

  it('reads at once when the firewall is up after a reboot, and starts the interval over', async () => {
    const store = useUpdateAvailabilityStore()
    mount(Host)
    await vi.advanceTimersByTimeAsync(MINUTES_15 / 2)
    bus.emit('instance:up')
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(MINUTES_15 - 1)
    expect(store.poll).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(store.poll).toHaveBeenCalledTimes(3)
  })

  it('reads at once when a firmware job ends', async () => {
    const store = useUpdateAvailabilityStore()
    const job = useFirmwareJobStore()
    mount(Host)
    job.$patch({ status: 'running' })
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledOnce()
    job.$patch({ status: 'done' })
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledTimes(2)
  })

  it('reads nothing of its own when a job ends while the Updates page reads it then', async () => {
    const store = useUpdateAvailabilityStore()
    vi.spyOn(store, 'pageTracks').mockReturnValue(true)
    const job = useFirmwareJobStore()
    mount(Host)
    job.$patch({ status: 'running' })
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledOnce()
    job.$patch({ status: 'done' })
    await vi.advanceTimersByTimeAsync(0)
    expect(store.poll).toHaveBeenCalledOnce()
  })
})
