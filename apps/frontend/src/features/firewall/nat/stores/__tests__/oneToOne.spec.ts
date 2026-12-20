import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useOneToOneStore } from '../oneToOne'

const uuid = '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b'

describe('one-to-one store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists the rules with their bucket, categories and listed fields', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid,
          enabled: '1',
          log: '0',
          sequence: '10',
          prio_group: '400000',
          interface: 'wan',
          '%interface': 'WAN',
          description: 'Web',
          category_colors: [{ uuid: 'c1', name: 'Servers', color: '#ff0000' }],
        },
        { uuid: 'auto1', enabled: '1', sequence: '1', prio_group: '100000', description: '' },
      ],
    })
    const { list } = useOneToOneStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/one_to_one/search_rule', undefined)
    expect(list.rows).toMatchObject([
      {
        id: uuid,
        automatic: false,
        enabled: true,
        log: false,
        sequence: 10,
        rank: 4,
        description: 'Web',
        categories: [{ id: 'c1', name: 'Servers', color: 'ff0000' }],
        fields: { interface: 'wan', '%interface': 'WAN' },
      },
      { id: 'auto1', automatic: true, rank: 1, categories: [] },
    ])
  })

  it('toggles several rules and their logging in one request each, and leaves it to apply', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { apply, toggle, toggleLog } = useOneToOneStore()
    api.postJson.mockResolvedValueOnce({ result: 'Enabled', changed: true })
    expect(await toggle.run(['a', 'b'], true)).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/one_to_one/toggle_rule/{uuid}/{enabled}',
      {},
      { uuid: 'a,b', enabled: '1' }
    )
    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    expect(await toggleLog.run(['a'], false)).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/one_to_one/toggle_rule_log/{uuid}/{log}',
      {},
      { uuid: 'a', log: '0' }
    )
    expect(apply.pending).toBe(true)

    // As the firewall answers: configd's "OK", with its newline.
    api.postJson.mockResolvedValueOnce({ status: 'OK\n' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/one_to_one/apply')
    expect(apply.pending).toBe(false)
    expect(apply.error).toBeNull()
  })

  it('stays pending when the firewall does not apply', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { apply, toggle } = useOneToOneStore()
    api.postJson.mockResolvedValueOnce({ result: 'Enabled', changed: true })
    await toggle.run(['a'], true)
    api.postJson.mockResolvedValueOnce({ status: 'error' })
    await apply.apply()
    expect(apply.pending).toBe(true)
    expect(apply.error?.[0]).toEqual({ key: 'errors.apply_status', params: { status: 'error' } })
  })

  it('moves rules before another in the order they were chosen', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { move } = useOneToOneStore()
    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    const target = { id: 't', description: 'Target', sequence: 5 }
    expect(await move.run(['b', 'a'], target as never)).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/one_to_one/move_rule_before/{selected_uuids}/{target_uuid}',
      {},
      { selected_uuids: 'b,a', target_uuid: 't' }
    )
    expect(api.postSearch).toHaveBeenCalled()
  })

  it('moves more rules than the firewall takes at once in turns, in order', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    api.postJson.mockResolvedValue({ status: 'ok' })
    const { move } = useOneToOneStore()
    const ids = Array.from({ length: 120 }, (_, i) => `r${i}`)
    expect(await move.run(ids, { id: 't', description: 'Target', sequence: 5 } as never)).toBe(true)
    expect(api.postJson.mock.calls.map(([, , params]) => params)).toEqual([
      { selected_uuids: ids.slice(0, 50).join(','), target_uuid: 't' },
      { selected_uuids: ids.slice(50, 100).join(','), target_uuid: 't' },
      { selected_uuids: ids.slice(100).join(','), target_uuid: 't' },
    ])
  })

  it('removes rules one at a time and stops at the first refused', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    api.getJson.mockResolvedValue({ rows: [] })
    const { apply, removeMany } = useOneToOneStore()
    api.postJson.mockResolvedValueOnce({ result: 'deleted' }).mockResolvedValueOnce({
      result: 'not found',
    })
    expect(await removeMany.run(['a', 'b', 'c'])).toBe(false)
    expect(api.postJson.mock.calls.map((call) => call[2])).toEqual([{ uuid: 'a' }, { uuid: 'b' }])
    // The one removed waits for the apply.
    expect(apply.pending).toBe(true)
  })

  it('leaves the batches moved to apply when a later one fails', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    api.postJson.mockResolvedValueOnce({ status: 'ok' }).mockRejectedValueOnce(new Error('down'))
    const { apply, move } = useOneToOneStore()
    const ids = Array.from({ length: 60 }, (_, i) => `r${i}`)
    expect(await move.run(ids, { id: 't', description: 'Target', sequence: 5 } as never)).toBe(
      false
    )
    expect(api.postJson).toHaveBeenCalledTimes(2)
    expect(apply.pending).toBe(true)
  })

  it('imports CSV and names the rows the firewall refused', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    api.getJson.mockResolvedValue({ rows: [] })
    const notify = vi.fn()
    bus.on('notify', notify)
    const { apply, importCsv } = useOneToOneStore()
    api.postJson.mockResolvedValueOnce({
      inserted: 1,
      updated: 0,
      validations: [{ sequence: 1, message: 'External subnet should match internal subnet.' }],
    })
    expect(await importCsv.run('a,b')).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/one_to_one/upload_rules', {
      payload: 'a,b',
    })
    expect(apply.pending).toBe(true)
    expect(rendered(notify.mock.calls[0]![0].message)).toContain(
      'Row 2: External subnet should match internal subnet.'
    )
    bus.off('notify', notify)
  })

  it('offers the aliases and networks for a network field', async () => {
    api.getJson.mockResolvedValue({
      single: { label: 'Single host or Network' },
      aliases: { label: 'Aliases', items: { web: 'web' } },
      networks: { label: 'Networks', items: { any: 'any', lan: 'LAN net' } },
    })
    const { networks } = useOneToOneStore()
    await networks.load()
    expect(api.getJson).toHaveBeenCalledWith('/firewall/one_to_one/list_network_select_options')
    expect(networks.data).toEqual([
      { value: 'web', label: 'web' },
      { value: 'any', label: 'any' },
      { value: 'lan', label: 'LAN net' },
    ])
  })
})
