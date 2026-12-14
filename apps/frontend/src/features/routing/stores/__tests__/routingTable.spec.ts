import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered, rendersAs } from '@/tests/messages'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useRoutingTableStore } from '../routingTable'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** The routing stores these tests use. */
const useRoutingStore = () => ({ table: useRoutingTableStore() })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
})

describe('routing table store', () => {
  const row = (proto: string, destination: string, gateway: string) => ({
    proto,
    destination,
    gateway,
    flags: 'UGS',
    netif: 'vtnet0',
    intf_description: 'WAN',
  })

  it('flattens grouped destinations, keeping each route its own protocol', async () => {
    vi.mocked(getJson).mockResolvedValue([
      {
        proto: 'ipv4',
        destination: 'default',
        gateway: null,
        flags: null,
        netif: null,
        _children: [row('ipv4', 'default', '10.11.70.1'), row('ipv6', 'default', 'fe80::1%vtnet0')],
      },
      { ...row('ipv4', '127.0.0.1', 'link#3'), netif: 'lo0', intf_description: '' },
    ])
    const store = useRoutingStore()
    await store.table.list.load()

    expect(getJson).toHaveBeenCalledWith('/diagnostics/interface/get_routes', undefined, undefined)
    expect(store.table.list.rows.map((r) => [r.protocol, r.gateway, r.interfaceName])).toEqual([
      ['IPv4', '10.11.70.1', 'WAN (vtnet0)'],
      ['IPv6', 'fe80::1%vtnet0', 'WAN (vtnet0)'],
      ['IPv4', 'link#3', 'lo0'],
    ])
    expect(store.table.list.error).toBeNull()
  })

  it('reports a failed load', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    const store = useRoutingStore()
    await store.table.list.load()

    expect(rendered(store.table.list.error)).toContain('Could not load the routing table.')
    expect(store.table.list.loading).toBe(false)
  })

  const sample = [
    { ...row('ipv4', 'default', '10.11.70.1') },
    { ...row('ipv6', 'default', 'fe80::1%vtnet0') },
    { ...row('ipv4', '10.0.0.0/24', 'link#2'), netif: 'em1', intf_description: 'LAN' },
  ]

  it('filters by family and search text', async () => {
    vi.mocked(getJson).mockResolvedValue(sample)
    const store = useRoutingStore()
    await store.table.list.load()

    expect(store.table.familyCounts).toEqual({ all: 3, ipv4: 2, ipv6: 1 })
    store.table.family = 'ipv6'
    expect(store.table.filtered.map((r) => r.gateway)).toEqual(['fe80::1%vtnet0'])
    store.table.family = 'all'
    store.table.search = ' lan '
    expect(store.table.filtered.map((r) => r.destination)).toEqual(['10.0.0.0/24'])
    expect(store.table.filtersActive).toBe(true)
  })

  it('reloads with resolve=yes when name resolution is switched on', async () => {
    vi.mocked(getJson).mockResolvedValue(sample)
    const store = useRoutingStore()
    await store.table.list.load()
    store.table.resolve = true
    await vi.waitFor(() =>
      expect(getJson).toHaveBeenLastCalledWith('/diagnostics/interface/get_routes', undefined, {
        resolve: 'yes',
      })
    )
  })

  describe('remove', () => {
    const entry = () => useRoutingStore().table.list.rows[0]!

    it('posts family, destination and gateway, then reloads', async () => {
      vi.mocked(getJson).mockResolvedValue(sample)
      vi.mocked(postJson).mockResolvedValue({ message: 'found' })
      const store = useRoutingStore()
      await store.table.list.load()
      const emit = vi.spyOn(bus, 'emit')

      expect(await store.table.removal.run(entry())).toBe(true)
      expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
        severity: 'success',
        message: rendersAs(
          'Route default via 10.11.70.1 removed from the routing table. A configured route returns on the next apply.'
        ),
      })
      emit.mockRestore()
      expect(postJson).toHaveBeenCalledWith('/diagnostics/interface/del_route', {
        family: 'ipv4',
        destination: 'default',
        gateway: '10.11.70.1',
      })
      expect(getJson).toHaveBeenCalledTimes(2)
      expect(store.table.removal.error).toBeNull()
    })

    it.each(['not_found', 'error'])('treats "%s" as a failure', async (message) => {
      vi.mocked(getJson).mockResolvedValue(sample)
      vi.mocked(postJson).mockResolvedValue({ message })
      const store = useRoutingStore()
      await store.table.list.load()
      // The list shows the failure (`ActionError`).
      store.table.removal.attach()
      const emit = vi.spyOn(bus, 'emit')

      expect(await store.table.removal.run(entry())).toBe(false)
      expect(emit).not.toHaveBeenCalled()
      emit.mockRestore()
      expect(rendered(store.table.removal.error)).toContain('default via 10.11.70.1')
      expect(store.table.removal.running).toBeNull()
      // The table reloads either way.
      expect(getJson).toHaveBeenCalledTimes(2)
    })

    it('reports a failed request', async () => {
      vi.mocked(getJson).mockResolvedValue(sample)
      vi.mocked(postJson).mockRejectedValue(new Error('offline'))
      const store = useRoutingStore()
      await store.table.list.load()
      store.table.removal.attach()

      expect(await store.table.removal.run(entry())).toBe(false)
      expect(rendered(store.table.removal.error)).toContain('Could not remove the route.')
    })
  })
})
