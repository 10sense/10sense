import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))

import { useAliasTablesStore } from '../aliasTables'

describe('alias tables store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.getJson.mockResolvedValue(['bogons', '__lan_network'])
    api.postJson.mockImplementation(async (path: string) =>
      path === '/firewall/alias_util/list/{alias}'
        ? {
            total: 12000,
            rows: [{ ip: '10.0.0.0/8', in_pass_p: 3, in_pass_b: 2048 }, { ip: '::1' }],
          }
        : { status: 'done' }
    )
  })

  it('lists the tables; none when configd does not answer', async () => {
    const { tables } = useAliasTablesStore()
    await tables.load()
    expect(tables.data).toEqual(['bogons', '__lan_network'])
    api.getJson.mockResolvedValueOnce(null)
    await tables.load()
    expect(tables.data).toEqual([])
  })

  it("asks the firewall for a page of a table's entries; a counter null where pf counts nothing", async () => {
    const store = useAliasTablesStore()
    store.show('bogons')
    store.search = '10.0'
    await store.entries.load({
      page: 3,
      itemsPerPage: 50,
      sortBy: [{ key: 'in_pass_p', order: 'desc' }],
    })
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/list/{alias}',
      { current: 3, rowCount: 50, sort: { in_pass_p: 'desc' }, searchPhrase: '10.0' },
      { alias: 'bogons' }
    )
    expect(store.entries.total).toBe(12000)
    expect(store.entries.rows).toMatchObject([
      {
        address: '10.0.0.0/8',
        table: 'bogons',
        counters: { in_pass_p: 3, in_pass_b: 2048, out_pass_p: null },
      },
      { address: '::1', table: 'bogons', counters: { in_pass_p: null } },
    ])
  })

  it("drops a table's entries as soon as another table is shown", async () => {
    const store = useAliasTablesStore()
    store.show('bogons')
    await store.entries.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    store.show('__lan_network')
    expect(store.entries).toMatchObject({ rows: [], total: 0, empty: null })
  })

  it('adds, removes and flushes, then reloads the entries', async () => {
    const store = useAliasTablesStore()
    store.show('bogons')
    await store.entries.load({ page: 2, itemsPerPage: 25, sortBy: [] })
    const listed = () =>
      api.postJson.mock.calls.filter(([path]) => path === '/firewall/alias_util/list/{alias}')

    expect(await store.add.run('bogons', '192.0.2.1')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/add/{alias}',
      { address: '192.0.2.1' },
      { alias: 'bogons' }
    )
    expect(await store.removal.run(store.entries.rows[0]!)).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/delete/{alias}',
      { address: '10.0.0.0/8' },
      { alias: 'bogons' }
    )
    expect(await store.flush.run('bogons')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/flush/{alias}',
      {},
      { alias: 'bogons' }
    )
    // The page shown, again after each.
    expect(listed().map(([, body]) => (body as { current: number }).current)).toEqual([2, 2, 2, 2])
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
