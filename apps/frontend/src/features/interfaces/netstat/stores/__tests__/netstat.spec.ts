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

  // The firewall's answers, shortened: netstat names its top level per command.
  it.each([
    [
      'interfaces',
      '/diagnostics/interface/get_interface_statistics',
      { statistics: { '[enc0] / enc0': { name: 'enc0', mtu: 1536 } } },
      ['[enc0] / enc0'],
    ],
    [
      'bpf',
      '/diagnostics/interface/get_bpf_statistics',
      {
        'bpf-statistics': {
          'bpf-entry': [
            {
              pid: 75657,
              'interface-name': 'pflog0',
              'header-complete': true,
              process: 'filterlog',
            },
            { pid: 89443, 'interface-name': 'vtnet0', locked: true, process: 'dhclient' },
          ],
        },
      },
      ['bpf-entry'],
    ],
    [
      'memory',
      '/diagnostics/interface/get_memory_statistics',
      { 'mbuf-statistics': { 'mbuf-current': 8203, 'mbuf-cache': 692 } },
      ['mbuf-current: 8,203', 'mbuf-cache: 692'],
    ],
    [
      'netisr',
      '/diagnostics/interface/get_netisr_statistics',
      {
        netisr: {
          protocol: [{ name: 'ip', protocol: 1, 'queue-limit': 1000, policy: 'default' }],
          workstream: [{ work: [{ workstream: 0, cpu: 0, name: 'ip', handled: 1610174 }] }],
        },
      },
      ['protocol', 'workstream'],
    ],
    [
      'protocol',
      '/diagnostics/interface/get_protocol_statistics',
      { statistics: { tcp: { 'sent-packets': 373782 }, udp: { 'received-datagrams': 144951 } } },
      ['tcp', 'udp'],
    ],
    [
      'sockets',
      '/diagnostics/interface/get_socket_statistics',
      {
        statistics: {
          'Active Internet connections': { 'udp4/[*:53-*:*]': { protocol: 'udp4' } },
          'Active UNIX domain sockets': [],
        },
      },
      ['Active Internet connections', 'Active UNIX domain sockets'],
    ],
  ] as const)(
    'loads %s from its endpoint, as the tree under its top level',
    async (section, path, answer, top) => {
      api.getJson.mockResolvedValue(answer)
      const { sections } = useNetstatStore()
      await sections[section].load()
      expect(api.getJson).toHaveBeenCalledWith(path)
      expect(sections[section].error).toBeNull()
      expect(sections[section].data?.map((node) => node.title)).toEqual(top)
    }
  )

  it('loads only the section asked for', async () => {
    api.getJson.mockResolvedValue({ netisr: { protocol: [] } })
    const { sections } = useNetstatStore()
    await sections.netisr.load()
    expect(api.getJson).toHaveBeenCalledTimes(1)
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

  it.each([null, {}, { message: 'error' }, { 'bpf-statistics': 'text' }, { statistics: {} }])(
    'fails on an answer that is not the section’s: %j',
    async (answer) => {
      api.getJson.mockResolvedValue(answer)
      const { sections } = useNetstatStore()
      await sections.bpf.load()
      expect(sections.bpf.error).not.toBeNull()
      expect(sections.bpf.data).toBeNull()
    }
  )

  it('loads an empty section as an empty tree', async () => {
    api.getJson.mockResolvedValue({ statistics: [] })
    const { sections } = useNetstatStore()
    await sections.sockets.load()
    expect(sections.sockets.error).toBeNull()
    expect(sections.sockets.data).toEqual([])
  })
})
