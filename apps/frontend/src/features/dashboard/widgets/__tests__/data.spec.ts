import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getJson } from '@/lib/api'
import { systemLoader } from '../data'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const information = { name: 'fw.example.org', versions: ['OPNsense 26.7-amd64'] }
const time = {
  uptime: '1 day, 02:03:04',
  loadavg: '0.1, 0.2, 0.3',
  datetime: 'now',
  config: 'then',
}
const calls = (path: string) => vi.mocked(getJson).mock.calls.filter(([p]) => p === path).length

describe('systemLoader', () => {
  beforeEach(() => {
    vi.mocked(getJson).mockReset()
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/diagnostics/system/system_time' ? time : information
    )
  })

  it('fetches name and versions once, and again only when told', async () => {
    let fresh = false
    const load = systemLoader(() => fresh)

    expect(await load()).toEqual({ information, time })
    await load()
    expect(calls('/diagnostics/system/system_information')).toBe(1)
    expect(calls('/diagnostics/system/system_time')).toBe(2)

    fresh = true
    await load()
    expect(calls('/diagnostics/system/system_information')).toBe(2)
  })
})
