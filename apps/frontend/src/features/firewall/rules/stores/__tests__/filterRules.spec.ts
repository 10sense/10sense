import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { allRules, floatingRules, useFilterRulesStore } from '../filterRules'

describe('filter rules store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({ rows: [] })
  })

  it('lists all rules with no interface, the floating ones with an empty one, else the view', async () => {
    const store = useFilterRulesStore()
    await store.list.load()
    expect(api.postSearch).toHaveBeenLastCalledWith('/firewall/filter/search_rule', {})
    store.view = floatingRules
    await store.list.load()
    expect(api.postSearch).toHaveBeenLastCalledWith('/firewall/filter/search_rule', {
      interface: '',
    })
    store.view = 'lan'
    store.inspect = true
    await store.list.load()
    expect(api.postSearch).toHaveBeenLastCalledWith('/firewall/filter/search_rule', {
      interface: 'lan',
      show_all: 1,
    })
  })

  it('buckets the rules by the first digit of sort_order; reads flags, statistics and legacy', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'ecd3a310894625657c6591b80daa956a',
          sort_order: '000001.1000001',
          enabled: '1',
          log: true,
          disabled: false,
          quick: false,
          evaluations: 4,
        },
        { uuid: 'a-1', enabled: '1', sequence: '100', sort_order: '200000.0000100' },
        { uuid: 'a-2', enabled: '0', sequence: '200', sort_order: '300010.0000200' },
        {
          uuid: 'c9fb95f8275a8a73ce4a68190ed7bc51',
          sort_order: '400000.1000033',
          legacy: true,
          description: 'Default allow LAN to any rule',
        },
      ],
    })
    const { list } = useFilterRulesStore()
    await list.load()
    expect(list.rows).toMatchObject([
      {
        automatic: true,
        rank: 0,
        enabled: true,
        log: true,
        fields: expect.objectContaining({ log: '1', disabled: '0', quick: '0' }),
        stats: { evaluations: 4, states: 0, packets: 0, bytes: 0 },
      },
      { id: 'a-1', automatic: false, enabled: true, rank: 2 },
      { id: 'a-2', enabled: false, rank: 3 },
      { automatic: true, legacy: true, rank: 4, description: 'Default allow LAN to any rule' },
    ])
    expect(list.rows[1]!.stats).toBeUndefined()
  })

  it('lists the views in upstream’s order, its own as hyphenated names', async () => {
    api.getJson.mockResolvedValue({
      floating: { label: 'Floating', items: [{ value: '__floating', label: 'Floating' }] },
      groups: { label: 'Groups', items: [{ value: 'wireguard', label: 'WireGuard (Group)' }] },
      interfaces: { label: 'Interfaces', items: [{ value: 'lan', label: 'LAN' }] },
      any: { label: 'Any', items: [{ value: '__any', label: 'All rules' }] },
    })
    const { views } = useFilterRulesStore()
    await views.load()
    expect(api.getJson).toHaveBeenCalledWith('/firewall/filter/get_interface_list')
    expect(views.data).toEqual([
      { value: 'floating-rules', label: 'Floating', kind: 'floating' },
      { value: 'wireguard', label: 'WireGuard (Group)', kind: 'group' },
      { value: 'lan', label: 'LAN', kind: 'interface' },
      { value: 'all-rules', label: 'All rules', kind: 'any' },
    ])
  })

  it('starts a new rule on the view it is added from, if that is an interface or a group', async () => {
    const offered = { lan: { value: 'LAN', selected: 0 }, wan: { value: 'WAN', selected: 0 } }
    api.getJson.mockResolvedValue({ rule: { interface: offered } })
    const store = useFilterRulesStore()
    const interfaceFrom = async (view: string, id?: string) => {
      store.newRuleView = view
      await store.editor.open(id)
      return store.editor.detail?.form.interface
    }
    expect(await interfaceFrom('wan')).toEqual(['wan'])
    expect(await interfaceFrom(allRules)).toEqual([])
    expect(await interfaceFrom(floatingRules)).toEqual([])
    expect(await interfaceFrom('nonsense')).toEqual([])
    expect(await interfaceFrom('wan', 'r1')).toEqual([])
  })

  it('lets a new rule on its view be saved as it opens', async () => {
    const offered = { lan: { value: 'LAN', selected: 0 }, wan: { value: 'WAN', selected: 0 } }
    api.getJson.mockResolvedValue({ rule: { interface: offered } })
    const store = useFilterRulesStore()
    const seededFrom = async (view: string, id?: string) => {
      store.newRuleView = view
      await store.editor.open(id)
      return store.editor.detail?.seeded ?? false
    }
    expect(await seededFrom('wan')).toBe(true)
    expect(await seededFrom(allRules)).toBe(false)
    expect(await seededFrom('wan', 'r1')).toBe(false)
  })

  it('refreshes the statistics, then lists the rules again', async () => {
    api.postJson.mockResolvedValue({ status: 'ok' })
    const { refreshStats } = useFilterRulesStore()
    expect(await refreshStats.run()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/filter/flush_inspect_cache')
    expect(api.postSearch).toHaveBeenCalledTimes(1)
  })

  it('turns several rules on in one request, and leaves it to apply', async () => {
    api.postJson.mockResolvedValue({ result: 'Enabled' })
    const { toggle, apply } = useFilterRulesStore()
    await toggle.run(['a-1', 'a-2'], true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/filter/toggle_rule/{uuid}/{enabled}',
      {},
      { uuid: 'a-1,a-2', enabled: '1' }
    )
    expect(apply.pending).toBe(true)
    api.postJson.mockResolvedValue({ status: 'OK' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/filter/apply', {}, undefined, {
      timeout: 120_000,
    })
  })
})
