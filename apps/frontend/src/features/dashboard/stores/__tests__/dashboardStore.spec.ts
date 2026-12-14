import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { useDashboardStore } from '../dashboardStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const information = { name: 'fw.example.org', versions: ['OPNsense 26.7-amd64'] }
const time = {
  uptime: '1 day, 02:03:04',
  loadavg: '0.1, 0.2, 0.3',
  datetime: 'now',
  config: 'then',
}
const respond = () =>
  vi.mocked(getJson).mockImplementation(async (path) => {
    if (path === '/diagnostics/system/system_time') return time
    if (path === '/diagnostics/system/system_information') return information
    return { rows: [] }
  })
const calls = (path: string) => vi.mocked(getJson).mock.calls.filter(([p]) => p === path).length

describe('dashboardStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getJson).mockReset()
  })

  it('fetches system information once and the rest on every refresh', async () => {
    respond()
    const store = useDashboardStore()

    await store.refresh()
    await store.refresh()

    expect(store.system).toEqual({ information, time })
    expect(calls('/diagnostics/system/system_information')).toBe(1)
    expect(calls('/diagnostics/system/system_time')).toBe(2)
    expect(store.lastUpdated).not.toBeNull()
  })

  it('keeps the last data of a card whose refresh fails, without affecting the others', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    respond()
    const store = useDashboardStore()
    await store.refresh()

    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/diagnostics/system/system_time' ? '<html></html>' : { rows: [] }
    )
    await store.refresh()

    expect(store.systemError).toBe('failed')
    expect(store.system?.information).toEqual(information)
    expect(store.gatewaysError).toBeNull()
  })
})
