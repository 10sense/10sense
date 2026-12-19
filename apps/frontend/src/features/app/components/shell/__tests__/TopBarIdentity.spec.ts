import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TopBarIdentity from '../TopBarIdentity.vue'

const request = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', request)
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  request.mockReset()
})

describe('TopBarIdentity', () => {
  it('names the browser host and checks it with HEAD every 30 seconds', async () => {
    request.mockResolvedValue({ ok: true })
    const wrapper = mount(TopBarIdentity)
    await flushPromises()
    expect(wrapper.text()).toContain(window.location.hostname)
    expect(wrapper.text()).toContain('(connected)')
    expect(request.mock.calls[0]![1]).toMatchObject({ method: 'HEAD' })

    request.mockRejectedValue(new TypeError('network'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(request).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('(disconnected)')
    expect(wrapper.get('.status-dot').classes()).toContain('text-error')

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(request).toHaveBeenCalledTimes(2)
  })
})
