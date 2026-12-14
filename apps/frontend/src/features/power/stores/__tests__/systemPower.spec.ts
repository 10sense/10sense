import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { reloadTo } from '@/lib/reload'
import { useSystemPowerStore } from '../systemPower'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ uptime: '00:01:00', loadavg: '0.1', datetime: 'now', config: 'then' })
  vi.mocked(reloadTo).mockReset()
})
afterEach(() => vi.useRealTimers())

describe('system power', () => {
  it.each(['halt', 'reboot'] as const)('sends %s and remembers it', async (action) => {
    const store = useSystemPowerStore()
    await expect(store.send.run(action)).resolves.toBe(true)
    expect(postJson).toHaveBeenCalledWith(`/core/system/${action}`)
    expect(store.accepted).toBe(action)
  })

  it.each(['halt', 'reboot'] as const)(
    '%s: loads the app afresh once the firewall is back',
    async (action) => {
      vi.useFakeTimers()
      await useSystemPowerStore().send.run(action)
      await vi.advanceTimersByTimeAsync(44_999)
      expect(reloadTo).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(reloadTo).toHaveBeenCalledExactlyOnceWith('/')
    }
  )

  it('does not load the app afresh when the firewall refuses', async () => {
    vi.useFakeTimers()
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    await useSystemPowerStore().send.run('reboot')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(reloadTo).not.toHaveBeenCalled()
  })

  it('sends nothing more once the firewall agreed', async () => {
    const store = useSystemPowerStore()
    await store.send.run('reboot')
    await store.send.run('halt')
    expect(postJson).toHaveBeenCalledTimes(1)
    expect(store.accepted).toBe('reboot')
  })

  it.each([
    ['refuses', () => vi.mocked(postJson).mockResolvedValue({ status: 'failed' })],
    ['cannot be reached', () => vi.mocked(postJson).mockRejectedValue(new Error('down'))],
    ['answers something else', () => vi.mocked(postJson).mockResolvedValue({})],
  ])('fails when the firewall %s', async (_, arrange) => {
    arrange()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = useSystemPowerStore()
    await expect(store.send.run('halt')).resolves.toBe(false)
    expect(store.accepted).toBeUndefined()
  })
})
