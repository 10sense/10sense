import { describe, expect, it, vi } from 'vitest'
import { getJson } from '@/lib/api'
import { hostNames } from '../reverseLookup'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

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
})
