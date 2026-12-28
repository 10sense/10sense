import { effectScope, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { streamEvents } from '@/lib/api'
import { useDashboardStore } from '../../stores/dashboardStore'
import { useWidgetPoll, useWidgetStream } from '../useWidgetPoll'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), streamEvents: vi.fn() }))

let scope: EffectScope
beforeEach(() => (scope = effectScope()))
afterEach(() => {
  scope.stop()
  vi.mocked(streamEvents).mockReset()
  vi.useRealTimers()
})

describe('useWidgetPoll', () => {
  it('loads once when it opens on a paused dashboard, and no more until resumed', async () => {
    vi.useFakeTimers()
    const store = useDashboardStore()
    store.paused = true
    const load = vi.fn(async () => 'data')
    const { data } = scope.run(() => useWidgetPoll(load, 1))!
    await vi.advanceTimersByTimeAsync(5000)
    expect(data.value).toBe('data')
    expect(load).toHaveBeenCalledTimes(1)

    store.paused = false
    await vi.advanceTimersByTimeAsync(0)
    expect(load).toHaveBeenCalledTimes(2)
    // Paused later: nothing is missing, so nothing loads.
    store.paused = true
    await vi.advanceTimersByTimeAsync(5000)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it.each([false, true])(
    'refresh loads again after a load under way, with the options of now (paused: %s)',
    async (paused) => {
      const store = useDashboardStore()
      store.paused = paused
      let option = 'old'
      const answers: (() => void)[] = []
      const { data, refresh } = scope.run(() =>
        useWidgetPoll(() => {
          const asked = option
          return new Promise<string>((resolve) => answers.push(() => resolve(asked)))
        })
      )!
      option = 'new'
      refresh()
      await flushPromises()
      expect(answers).toHaveLength(1)

      answers[0]!()
      await flushPromises()
      expect(answers).toHaveLength(2)
      answers[1]!()
      await flushPromises()
      expect(data.value).toBe('new')
    }
  )
})

describe('useWidgetStream', () => {
  const stream = (mayBeEmpty?: boolean) =>
    scope.run(() => useWidgetStream('/diagnostics/cpu_usage/stream', () => {}, { mayBeEmpty }))!

  it('has failed when it ends without an event, unless it may', async () => {
    vi.mocked(streamEvents).mockResolvedValue()
    const strict = stream()
    const lenient = stream(true)
    await flushPromises()
    expect(strict.failed.value).toBe(true)
    expect(lenient.failed.value).toBe(false)
    expect(lenient.ended.value).toBe(true)
  })

  it('has not failed when it ends after an event', async () => {
    vi.mocked(streamEvents).mockImplementation(async (_path, onData) => onData('1'))
    const { failed } = stream()
    await flushPromises()
    expect(failed.value).toBe(false)
  })
})
