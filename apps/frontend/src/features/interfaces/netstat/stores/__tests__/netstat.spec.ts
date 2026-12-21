import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))

import { useNetstatStore } from '../netstat'

describe('netstat store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('loads a section from its endpoint, as the tree under "statistics"', async () => {
    api.getJson.mockResolvedValue({
      statistics: { 'mbuf-statistics': { 'mbuf-current': 1024, 'mbuf-cache': 6118 } },
    })
    const { sections } = useNetstatStore()
    await sections.memory.load()
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/interface/get_memory_statistics')
    expect(sections.memory.data).toEqual([
      {
        value: '/mbuf-statistics',
        title: 'mbuf-statistics',
        children: [
          { value: '/mbuf-statistics/mbuf-current', title: 'mbuf-current: 1,024' },
          { value: '/mbuf-statistics/mbuf-cache', title: 'mbuf-cache: 6,118' },
        ],
      },
    ])
    expect(sections.interfaces.data).toBeNull()
  })

  it('keeps upstream’s names of interfaces and sockets', async () => {
    api.getJson.mockResolvedValue({
      statistics: { '[LAN] (vtnet0) / 10.0.0.1': { name: 'vtnet0', mtu: 1500 } },
    })
    const { sections } = useNetstatStore()
    await sections.interfaces.load()
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/interface/get_interface_statistics')
    expect(sections.interfaces.data?.[0]?.title).toBe('[LAN] (vtnet0) / 10.0.0.1')
  })

  it('fails on an answer that is not netstat’s', async () => {
    api.getJson.mockResolvedValue(null)
    const { sections } = useNetstatStore()
    await sections.bpf.load()
    expect(sections.bpf.error).not.toBeNull()
  })
})
