import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ postJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))

import { useStatesStore } from '../states'

const row = {
  id: 'ce59226b00000000/2cd47352',
  label: '0d5ac3e1-4a5c-4b7e-9c55-2c1f3c8e8a10',
  descr: 'Allow LAN',
  interface: 'LAN',
  direction: 'in',
  proto: 'tcp',
  src_addr: '10.11.10.156',
  src_port: '39238',
  nat_addr: null,
  nat_port: null,
  dst_addr: '2001:db8::1',
  dst_port: '443',
  gateway: null,
  state: 'ESTABLISHED:ESTABLISHED',
}

const calls = (path: string) => api.postJson.mock.calls.filter(([p]) => p === path)

describe('states store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/firewall/query_states'
        ? { total: 38, rowCount: 1, current: 1, rows: [row] }
        : path === '/diagnostics/firewall/kill_states'
          ? { result: 'ok', dropped_states: 4 }
          : { result: 'ok' }
    )
  })

  it('asks the firewall for a page, searched and by rule; ends as upstream shows them', async () => {
    const store = useStatesStore()
    store.search = 'tcp'
    store.rule = 'abc'
    await store.states.load({
      page: 2,
      itemsPerPage: 50,
      sortBy: [{ key: 'proto', order: 'desc' }],
    })
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/query_states', {
      current: 2,
      rowCount: 50,
      sort: { proto: 'desc' },
      searchPhrase: 'tcp',
      ruleid: 'abc',
    })
    expect(store.states.total).toBe(38)
    expect(store.states.rows).toEqual([
      {
        id: row.id,
        interface: 'LAN',
        direction: 'in',
        proto: 'tcp',
        source: { address: '10.11.10.156', port: '39238' },
        nat: null,
        destination: { address: '2001:db8::1', port: '443' },
        gateway: '',
        state: 'ESTABLISHED:ESTABLISHED',
        rule: { label: row.label, descr: 'Allow LAN' },
      },
    ])
  })

  it('leaves the rule out when there is none', async () => {
    const store = useStatesStore()
    await store.states.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/query_states', {
      current: 1,
      rowCount: 25,
    })
  })

  it('drops a state by its id and creator, then reloads the page', async () => {
    const store = useStatesStore()
    await store.states.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    const notified = vi.fn()
    bus.on('notify', notified)
    expect(await store.removal.run(store.states.rows[0]!)).toBe(true)
    bus.off('notify', notified)
    expect(api.postJson).toHaveBeenCalledWith(
      '/diagnostics/firewall/del_state/{stateid}/{creatorid}',
      {},
      { stateid: 'ce59226b00000000', creatorid: '2cd47352' }
    )
    expect(calls('/diagnostics/firewall/query_states')).toHaveLength(2)
    expect(rendered(notified.mock.calls[0]![0].message)).toBe('Dropped 1 state.')
  })

  it('drops the chosen states one by one', async () => {
    const store = useStatesStore()
    await store.states.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    expect(await store.removeMany.run(['a/1', 'b/2'])).toBe(true)
    expect(
      calls('/diagnostics/firewall/del_state/{stateid}/{creatorid}').map(([, , p]) => p)
    ).toEqual([
      { stateid: 'a', creatorid: '1' },
      { stateid: 'b', creatorid: '2' },
    ])
    expect(calls('/diagnostics/firewall/query_states')).toHaveLength(2)
  })

  it('kills the states the search and the rule match, and says how many went', async () => {
    const store = useStatesStore()
    store.search = ' 10.0.0.1 '
    store.rule = 'abc'
    await store.states.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    expect(store.filtered).toBe(true)
    const notified = vi.fn()
    bus.on('notify', notified)
    expect(await store.kill.run()).toBe(true)
    bus.off('notify', notified)
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/kill_states', {
      filter: '10.0.0.1',
      ruleid: 'abc',
    })
    expect(rendered(notified.mock.calls[0]![0].message)).toBe('Dropped 4 states.')
  })

  it('kills by the search of the page shown, not one still being typed', async () => {
    const store = useStatesStore()
    expect(store.filtered).toBe(false)
    store.search = '10.0.0.5'
    await store.states.load({ page: 1, itemsPerPage: 25, sortBy: [] })
    store.search = '10.0'
    await store.kill.run()
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/kill_states', {
      filter: '10.0.0.5',
    })
  })

  it('fails a kill the firewall refuses', async () => {
    api.postJson.mockResolvedValue({ result: 'failed' })
    const store = useStatesStore()
    expect(await store.kill.run()).toBe(false)
  })

  it('resets the state table and source tracking', async () => {
    const store = useStatesStore()
    expect(await store.flushStates.run()).toBe(true)
    expect(await store.flushSources.run()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/flush_states', {})
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/flush_sources', {})
  })
})
