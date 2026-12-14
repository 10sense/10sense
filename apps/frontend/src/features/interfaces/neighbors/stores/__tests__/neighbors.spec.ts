import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useNeighborStore } from '../neighbor'

describe('Neighbor store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('lists the entries; only those added here can be edited', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'a',
          etheraddr: 'bc:24:11:00:00:25',
          ipaddress: '10.11.11.25',
          descr: 'Mail host',
          origin: 'manual',
        },
        {
          uuid: 'plugin-1',
          etheraddr: 'bc:24:11:00:00:26',
          ipaddress: 'fd00::26',
          descr: '',
          origin: 'kea',
        },
      ],
    })
    const { list } = useNeighborStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'a',
        mac: 'bc:24:11:00:00:25',
        ip: '10.11.11.25',
        description: 'Mail host',
        origin: 'manual',
        editable: true,
      },
      {
        id: 'plugin-1',
        mac: 'bc:24:11:00:00:26',
        ip: 'fd00::26',
        description: '',
        origin: 'kea',
        editable: false,
      },
    ])
  })

  it('removes an entry by its uuid, then has a change to apply', async () => {
    api.postJson.mockResolvedValue({ result: 'deleted' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const { removal, apply } = useNeighborStore()
    removal.attach()
    await removal.run('a', 'Mail host')
    expect(api.postJson).toHaveBeenCalledWith(
      '/interfaces/neighbor_settings/del_item/{uuid}',
      {},
      { uuid: 'a' }
    )
    expect(apply.pending).toBe(true)
  })

  it('maps the validations of the firewall to the fields', async () => {
    api.getJson.mockResolvedValue({
      neighbor: { etheraddr: '', ipaddress: '', descr: '', origin: '' },
    })
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'neighbor.etheraddr': 'Invalid MAC address.' },
    })
    const { editor } = useNeighborStore()
    await editor.open()
    expect(
      await editor.save({ ...editor.detail!.form, etheraddr: 'x', ipaddress: '10.11.11.27' })
    ).toBe(false)
    expect(editor.validations).toEqual({ etheraddr: 'Invalid MAC address.' })
  })
})
