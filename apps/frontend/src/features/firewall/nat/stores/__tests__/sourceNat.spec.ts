import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useSourceNatStore } from '../sourceNat'

const modes = (selected: string) => ({
  filter: {
    general: {
      snat_mode: Object.fromEntries(
        ['automatic', 'hybrid', 'advanced', 'disabled'].map((mode) => [
          mode,
          { value: `${mode} label`, selected: mode === selected ? 1 : 0 },
        ])
      ),
    },
  },
})

describe('source NAT store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({ rows: [] })
  })

  it('reads the mode, and lists by the saved one', async () => {
    api.getJson.mockResolvedValue(modes('automatic'))
    const store = useSourceNatStore()
    expect(store.listedMode).toBeNull()
    await store.mode.load()
    expect(api.getJson).toHaveBeenCalledWith('/firewall/source_nat/get')
    expect(store.mode.form).toEqual({ snat_mode: 'automatic' })
    expect(store.mode.options?.map(({ value }) => value)).toEqual([
      'automatic',
      'hybrid',
      'advanced',
      'disabled',
    ])
    store.mode.form!.snat_mode = 'hybrid'
    // Not until it is saved.
    expect(store.listedMode).toBe('automatic')
  })

  it('saves the mode, leaves it to apply, and lists the rules of the new mode', async () => {
    api.getJson.mockResolvedValue(modes('automatic'))
    const store = useSourceNatStore()
    await store.mode.load()
    store.mode.form!.snat_mode = 'hybrid'
    api.postJson.mockResolvedValueOnce({ result: 'saved' })
    expect(await store.mode.save()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/source_nat/set', {
      filter: { general: { snat_mode: 'hybrid' } },
    })
    expect(store.listedMode).toBe('hybrid')
    expect(store.apply.pending).toBe(true)
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/source_nat/search_rule', undefined)
  })

  it('lists the generated rules as automatic', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'automatic_wan',
          enabled: '1',
          sequence: '2',
          interface: 'wan',
          source_net: 'lan,127.0.0.0/8',
          description: 'Auto created rule',
          is_automatic: true,
          prio_group: '500000',
          category_colors: [],
        },
      ],
    })
    const { list } = useSourceNatStore()
    await list.load()
    expect(list.rows).toMatchObject([{ id: 'automatic_wan', automatic: true, rank: 5 }])
  })

  it('offers the port aliases and well-known ports, with any first', async () => {
    api.getJson.mockResolvedValue({
      single: { label: 'Single port or range' },
      aliases: { label: 'Aliases', items: { webports: 'webports' } },
      ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } },
    })
    const { ports } = useSourceNatStore()
    await ports.load()
    expect(api.getJson).toHaveBeenCalledWith('/firewall/source_nat/list_port_select_options')
    expect(ports.data).toEqual([
      { value: 'webports', label: 'webports' },
      { value: '', label: 'any' },
      { value: 'https', label: 'HTTPS (443)' },
    ])
  })
})
