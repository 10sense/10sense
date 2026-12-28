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

    // On its own again, as it failed on its own; the new address after it.
    vi.advanceTimersByTime(1)
    await hosts.lookUp(['192.0.2.1', '192.0.2.2'])
    expect(getJson).toHaveBeenCalledTimes(3)
    expect(hosts.names.get('192.0.2.1')).toBe('one.example')

    // Answered, with or without a name: not asked again.
    vi.advanceTimersByTime(600_000)
    await hosts.lookUp(['192.0.2.1', '192.0.2.2'])
    expect(getJson).toHaveBeenCalledTimes(3)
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

  it('sends one request at a time, with what came to wait meanwhile in one batch', async () => {
    const answers: ((found: unknown) => void)[] = []
    vi.mocked(getJson).mockImplementation(
      () => new Promise((resolve) => void answers.push(resolve))
    )
    const hosts = hostNames()
    const first = hosts.lookUp(['192.0.2.1'])
    void hosts.lookUp(['192.0.2.2'])
    const last = hosts.lookUp(['192.0.2.3', '192.0.2.1'])
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(hosts.names.get('192.0.2.3')).toBeNull()

    answers[0]!({})
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(2))
    expect(vi.mocked(getJson).mock.calls[1]?.[2]).toEqual({
      'address[0]': '192.0.2.2',
      'address[1]': '192.0.2.3',
    })
    expect(hosts.busy.value).toBe(true)

    answers[1]!({})
    await Promise.all([first, last])
    expect(hosts.busy.value).toBe(false)
  })

  it('looks the addresses of a failed batch up again in batches of half the size', async () => {
    vi.useFakeTimers()
    const hosts = hostNames()
    const addresses = Array.from({ length: 4 }, (_, i) => `192.0.2.${i}`)
    const asked = () =>
      vi.mocked(getJson).mock.calls.map(([, , query]) => Object.values(query ?? {}))

    vi.mocked(getJson).mockRejectedValueOnce(new Error('timeout'))
    await hosts.lookUp(addresses)
    // The first half fails again, the second is answered.
    vi.mocked(getJson).mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({})
    vi.advanceTimersByTime(120_001)
    await hosts.lookUp(addresses)
    expect(asked().slice(1)).toEqual([
      ['192.0.2.0', '192.0.2.1'],
      ['192.0.2.2', '192.0.2.3'],
    ])

    vi.advanceTimersByTime(120_001)
    await hosts.lookUp(addresses)
    expect(asked().slice(3)).toEqual([['192.0.2.0'], ['192.0.2.1']])
  })
})
