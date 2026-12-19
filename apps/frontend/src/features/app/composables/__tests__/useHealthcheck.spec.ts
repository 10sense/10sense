import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { useHealthStore } from '../../stores/healthStore'
import { useHealthcheck } from '../useHealthcheck'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

let visibility: DocumentVisibilityState = 'visible'

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

const Host = defineComponent({
  setup() {
    useHealthcheck()
    return () => null
  },
})

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  bus.all.clear()
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.spyOn(useHealthStore(), 'poll').mockResolvedValue()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useHealthcheck', () => {
  it('polls at once, then every 30 seconds, until its component goes', async () => {
    const health = useHealthStore()
    const wrapper = mount(Host)
    expect(health.poll).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(29_999)
    expect(health.poll).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(health.poll).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(health.poll).toHaveBeenCalledTimes(2)
  })

  it('pauses while the tab is hidden, and polls at once when it is shown', async () => {
    const health = useHealthStore()
    mount(Host)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(120_000)
    expect(health.poll).toHaveBeenCalledOnce()

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(health.poll).toHaveBeenCalledTimes(2)
  })

  it('polls at once and every 2.5 seconds while a reboot is pending, also hidden', async () => {
    const health = useHealthStore()
    mount(Host)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(0)
    bus.emit('instance:reboot')
    await vi.advanceTimersByTimeAsync(0)
    expect(health.poll).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(2500)
    expect(health.poll).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(2500)
    expect(health.poll).toHaveBeenCalledTimes(4)
  })

  it('goes on with a pending reboot when its component comes again', async () => {
    const health = useHealthStore()
    mount(Host).unmount()
    bus.emit('instance:reboot')
    mount(Host)
    await vi.advanceTimersByTimeAsync(2500)
    expect(health.poll).toHaveBeenCalledTimes(3)
  })
})
