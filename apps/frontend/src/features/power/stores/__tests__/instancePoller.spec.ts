import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { useInstancePollerStore } from '../instancePoller'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const answer = { uptime: '00:01:00', loadavg: '0.1', datetime: 'now', config: 'then' }

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(answer)
})
afterEach(() => vi.useRealTimers())

describe('instance poller', () => {
  it('asks nothing for 45 seconds', async () => {
    const back = vi.fn()
    void useInstancePollerStore().waitForInstance().then(back)
    await vi.advanceTimersByTimeAsync(44_999)
    expect(getJson).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(getJson).toHaveBeenCalledWith('/diagnostics/system/system_time', undefined, undefined, {
      timeout: 2500,
      retry: false,
    })
    expect(back).toHaveBeenCalled()
  })

  it('asks again every 2.5 seconds until the firewall answers', async () => {
    vi.mocked(getJson)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce('<html>starting</html>')
    const back = vi.fn()
    void useInstancePollerStore().waitForInstance().then(back)
    await vi.advanceTimersByTimeAsync(45_000)
    await vi.advanceTimersByTimeAsync(2500)
    expect(back).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2500)
    expect(back).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(getJson).toHaveBeenCalledTimes(3)
  })
})
