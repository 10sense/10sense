import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getJson } from '@/lib/api'
import { hostNames } from '../reverseLookup'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

beforeEach(() => void vi.mocked(getJson).mockReset())
afterEach(() => vi.useRealTimers())

describe('hostNames', () => {
  it('is busy while a lookup runs, and looks each address up once', async () => {
    let answer!: (found: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const hosts = hostNames()

    const running = hosts.lookUp(['192.0.2.1', '192.0.2.2', '192.0.2.1'])
    expect(hosts.busy.value).toBe(true)
    expect(hosts.names.get('192.0.2.1')).toBeNull()

    answer({ '192.0.2.1': 'one.example', '192.0.2.2': false })
    await running
    expect(hosts.busy.value).toBe(false)
    expect(hosts.names.get('192.0.2.1')).toBe('one.example')
    expect(hosts.names.get('192.0.2.2')).toBe('')

    await hosts.lookUp(['192.0.2.1'])
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(hosts.busy.value).toBe(false)
  })

  it('looks an address up again once two minutes have passed since its lookup failed', async () => {
    vi.useFakeTimers()
    const hosts = hostNames()
    vi.mocked(getJson).mockRejectedValueOnce(new Error('down'))
    await hosts.lookUp(['192.0.2.1'])
    expect(hosts.names.get('192.0.2.1')).toBe('')
    expect(hosts.busy.value).toBe(false)

    vi.mocked(getJson).mockResolvedValue({ '192.0.2.1': 'one.example', '192.0.2.2': false })
    vi.advanceTimersByTime(120_000)
    await hosts.lookUp(['192.0.2.1'])
    expect(getJson).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await hosts.lookUp(['192.0.2.1', '192.0.2.2'])
    expect(getJson).toHaveBeenCalledTimes(2)
    expect(hosts.names.get('192.0.2.1')).toBe('one.example')

    // Answered, with or without a name: not asked again.
    vi.advanceTimersByTime(600_000)
    await hosts.lookUp(['192.0.2.1', '192.0.2.2'])
    expect(getJson).toHaveBeenCalledTimes(2)
  })

  it('marks only the addresses of the batch that failed', async () => {
    vi.useFakeTimers()
    const hosts = hostNames()
    const addresses = Array.from({ length: 51 }, (_, i) => `192.0.2.${i}`)
    vi.mocked(getJson).mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('down'))
    await hosts.lookUp(addresses)

    vi.mocked(getJson).mockResolvedValue({})
    vi.advanceTimersByTime(120_001)
    await hosts.lookUp(addresses)
    expect(vi.mocked(getJson).mock.calls[2]?.[2]).toEqual({ 'address[0]': '192.0.2.50' })
    expect(getJson).toHaveBeenCalledTimes(3)
  })
})
