import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { reloadTo } from '@/lib/reload'
import { useSystemPowerStore } from '../systemPower'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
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
    '%s: announces the reboot, and loads the app afresh once the firewall is back',
    async (action) => {
      const reboots = vi.fn()
      bus.on('instance:reboot', reboots)
      await useSystemPowerStore().send.run(action)
      expect(reboots).toHaveBeenCalledOnce()
      await flushPromises()
      expect(reloadTo).not.toHaveBeenCalled()
      bus.emit('instance:up')
      await flushPromises()
      expect(reloadTo).toHaveBeenCalledExactlyOnceWith('/')
    }
  )

  it('neither announces a reboot nor loads the app afresh when the firewall refuses', async () => {
    const reboots = vi.fn()
    bus.on('instance:reboot', reboots)
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    await useSystemPowerStore().send.run('reboot')
    bus.emit('instance:up')
    await flushPromises()
    expect(reboots).not.toHaveBeenCalled()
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
