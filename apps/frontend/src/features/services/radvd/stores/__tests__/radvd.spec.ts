import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useRadvdEntriesStore } from '../entries'
import { useRadvdServiceStore } from '../service'

describe('Router Advertisements stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    sessionStorage.clear()
    vi.resetAllMocks()
  })

  it('reads entries with their interface and mode names', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'a',
          enabled: '1',
          interface: 'lan',
          '%interface': 'LAN',
          mode: 'stateless',
          '%mode': 'Stateless',
          MinRtrAdvInterval: '200',
          MaxRtrAdvInterval: '600',
        },
        {
          uuid: 'b',
          enabled: '0',
          interface: 'opt1',
          mode: 'managed',
          MinRtrAdvInterval: '3',
          MaxRtrAdvInterval: '4',
        },
      ],
    })
    const { list, entryName } = useRadvdEntriesStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'a',
        enabled: true,
        interface: 'lan',
        interfaceName: 'LAN',
        mode: 'Stateless',
        minInterval: '200',
        maxInterval: '600',
      },
      {
        id: 'b',
        enabled: false,
        interface: 'opt1',
        interfaceName: 'opt1',
        mode: 'managed',
        minInterval: '3',
        maxInterval: '4',
      },
    ])
    expect(entryName({ interface: 'lan' })).toBe('LAN')
  })

  it('marks a toggle pending and reloads the entries', async () => {
    api.postJson.mockResolvedValue({ result: 'Enabled' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const entries = useRadvdEntriesStore()
    const service = useRadvdServiceStore()
    entries.toggle.attach()
    await entries.toggle.run('a', true, 'LAN')
    expect(api.postJson).toHaveBeenCalledWith(
      '/radvd/settings/toggle_entry/{uuid}/{enabled}',
      {},
      { uuid: 'a', enabled: '1' }
    )
    expect(service.apply.pending).toBe(true)
    expect(api.postSearch).toHaveBeenCalledWith('/radvd/settings/search_entry')
  })

  it('asks the firewall to check an entry', async () => {
    api.getJson.mockResolvedValue({
      entries: { interface: { lan: { value: 'LAN', selected: 1 } }, AdvLinkMTU: '5' },
    })
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'entries.AdvLinkMTU': 'AdvLinkMTU must be between 1280 and 65535 bytes.' },
    })
    const { editor } = useRadvdEntriesStore()
    await editor.open('a')
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      AdvLinkMTU: 'AdvLinkMTU must be between 1280 and 65535 bytes.',
    })
    expect(api.postJson).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { entries: expect.objectContaining({ interface: 'lan', AdvLinkMTU: '5' }) },
      { module: 'radvd', controller: 'settings', path: 'entries', uuid: 'a' }
    )
  })

  it('keeps nothing pending when the firewall does not remove an entry', async () => {
    api.postJson.mockResolvedValue({ result: 'failed' })
    const entries = useRadvdEntriesStore()
    const service = useRadvdServiceStore()
    entries.removal.attach()
    await entries.removal.run('a', 'LAN')
    expect(service.apply.pending).toBe(false)
  })
})
