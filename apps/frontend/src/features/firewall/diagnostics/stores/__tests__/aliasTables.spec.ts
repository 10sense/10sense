import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useAliasTablesStore } from '../aliasTables'

describe('alias tables store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.getJson.mockImplementation(async (path: string) =>
      path === '/firewall/alias_util/aliases'
        ? ['bogons', '__lan_network']
        : { rows: [{ ip: '10.0.0.0/8', in_pass_p: 3, in_pass_b: 2048 }, { ip: '::1' }] }
    )
    api.postJson.mockResolvedValue({ status: 'done' })
  })

  it('lists the tables; none when configd does not answer', async () => {
    const { tables } = useAliasTablesStore()
    await tables.load()
    expect(tables.data).toEqual(['bogons', '__lan_network'])
    api.getJson.mockResolvedValueOnce(null)
    await tables.load()
    expect(tables.data).toEqual([])
  })

  it("shows a table's entries, a counter null where pf counts nothing", async () => {
    const store = useAliasTablesStore()
    await store.show('bogons')
    expect(api.getJson).toHaveBeenCalledWith('/firewall/alias_util/list/{alias}', {
      alias: 'bogons',
    })
    expect(store.entries.rows).toMatchObject([
      {
        address: '10.0.0.0/8',
        table: 'bogons',
        counters: { in_pass_p: 3, in_pass_b: 2048, out_pass_p: null },
      },
      { address: '::1', table: 'bogons', counters: { in_pass_p: null } },
    ])
  })

  it('adds, removes and flushes, then reloads the entries', async () => {
    const store = useAliasTablesStore()
    await store.show('bogons')
    api.getJson.mockClear()

    expect(await store.add.run('bogons', '192.0.2.1')).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/alias_util/add/{alias}',
      { address: '192.0.2.1' },
      { alias: 'bogons' }
    )
    expect(await store.removal.run(store.entries.rows[0]!)).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/alias_util/delete/{alias}',
      { address: '10.0.0.0/8' },
      { alias: 'bogons' }
    )
    expect(await store.flush.run('bogons')).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/alias_util/flush/{alias}',
      {},
      { alias: 'bogons' }
    )
    expect(api.getJson).toHaveBeenCalledTimes(3)
  })

  it('says why the firewall did not add an address', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    const store = useAliasTablesStore()
    api.postJson.mockResolvedValueOnce({ status: 'not_an_address' })
    expect(await store.add.run('bogons', 'host name')).toBe(false)
    api.postJson.mockResolvedValueOnce({ status: 'failed', status_msg: 'nonexistent alias x' })
    expect(await store.add.run('x', '192.0.2.1')).toBe(false)
    bus.off('notify', notify)
    expect(notify.mock.calls.map(([{ message }]) => rendered(message))).toEqual([
      'Could not add host name to bogons. host name is not an address.',
      'Could not add 192.0.2.1 to x. nonexistent alias x',
    ])
  })

  it('finds the tables that hold an address, or says why not', async () => {
    const store = useAliasTablesStore()
    api.postJson.mockResolvedValueOnce({ status: 'ok', matches: ['bogons'] })
    expect(await store.references.run('127.0.0.1')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/alias_util/find_references', {
      ip: '127.0.0.1',
    })
    expect(store.matches).toEqual(['bogons'])

    api.postJson.mockResolvedValueOnce({ status: 'ok', matches: null })
    await store.references.run('192.0.2.1')
    expect(store.matches).toEqual([])

    const stop = store.references.attach()
    api.postJson.mockResolvedValueOnce({ status: 'Not an IP address!' })
    expect(await store.references.run('x y')).toBe(false)
    expect(store.matches).toBeNull()
    expect(rendered(store.references.error)).toBe('Could not look up x y. Not an IP address!')
    stop()
  })
})
