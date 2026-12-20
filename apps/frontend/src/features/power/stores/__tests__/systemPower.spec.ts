import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useSystemPowerStore } from '../systemPower'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ uptime: '00:01:00', loadavg: '0.1', datetime: 'now', config: 'then' })
})
afterEach(() => vi.useRealTimers())

describe('system power', () => {
  it.each(['halt', 'reboot'] as const)('sends %s and remembers it', async (action) => {
    const store = useSystemPowerStore()
    await expect(store.send.run(action)).resolves.toBe(true)
    expect(postJson).toHaveBeenCalledWith(`/core/system/${action}`)
    expect(store.accepted).toBe(action)
  })

  it.each(['halt', 'reboot'] as const)('%s: announces the reboot', async (action) => {
    const reboots = vi.fn()
    bus.on('instance:reboot', reboots)
    await useSystemPowerStore().send.run(action)
    expect(reboots).toHaveBeenCalledOnce()
  })

  it('announces no reboot when the firewall refuses', async () => {
    const reboots = vi.fn()
    bus.on('instance:reboot', reboots)
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    await useSystemPowerStore().send.run('reboot')
    expect(reboots).not.toHaveBeenCalled()
  })

  it('is ready for another action once the firewall is back', async () => {
    const store = useSystemPowerStore()
    await store.send.run('reboot')
    bus.emit('instance:up')
    expect(store.accepted).toBeUndefined()
    await store.send.run('halt')
    expect(postJson).toHaveBeenCalledTimes(2)
    expect(store.accepted).toBe('halt')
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
