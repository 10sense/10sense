import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useGifStore } from '../gif'
import { useVxlanStore } from '../vxlan'

describe('Tunnel stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('offers the interfaces and virtual IPs for the local end, and a typed address', async () => {
    api.getJson.mockResolvedValue({
      single: { label: 'Manual address' },
      interfaces: { items: { lan: 'LAN', wan: 'WAN' }, title: 'Interfaces' },
      carp: { items: { wan_vip1: '10.0.0.9/24 (vip)' }, title: 'CARP' },
      ipalias: { title: 'IP Alias' },
    })
    const { addresses } = useGifStore()
    await addresses.load()
    expect(api.getJson).toHaveBeenCalledWith('/interfaces/gif_settings/get_if_options')
    expect(addresses.data).toEqual({
      manualLabel: 'Manual address',
      options: [
        { value: 'lan', label: 'LAN' },
        { value: 'wan', label: 'WAN' },
        { value: 'wan_vip1', label: '10.0.0.9/24 (vip)' },
      ],
    })
  })

  it('adds a GIF tunnel without its device name, which the firewall assigns', async () => {
    api.getJson.mockResolvedValue({
      gif: {
        'local-addr': '',
        gifif: '',
        'remote-addr': '',
        'tunnel-local-addr': '',
        'tunnel-remote-addr': '',
        'tunnel-remote-net': '32',
        link1: '0',
        link2: '0',
        noclamp: '0',
        descr: '',
      },
    })
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'n' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useGifStore()
    await store.editor.open(undefined)
    await store.editor.save({
      ...store.editor.detail!.form,
      'local-addr': 'wan',
      'remote-addr': '198.51.100.1',
      'tunnel-local-addr': '10.0.0.1',
      'tunnel-remote-addr': '10.0.0.2',
    })
    const [path, body] = api.postJson.mock.calls[0]!
    expect(path).toBe('/interfaces/gif_settings/add_item')
    expect(body.gif).toMatchObject({ 'local-addr': 'wan', 'remote-addr': '198.51.100.1' })
    expect(body.gif).not.toHaveProperty('gifif')
    expect(store.apply.pending).toBe(true)
  })

  it('names VXLAN devices by number', async () => {
    api.postSearch.mockResolvedValue({
      rows: [{ uuid: 'v', deviceId: '2', vxlanid: '222', vxlanlocal: '3.3.3.3' }],
    })
    const { list } = useVxlanStore()
    await list.load()
    expect(list.rows).toEqual([{ id: 'v', device: 'vxlan2', vni: '222', sourceAddress: '3.3.3.3' }])
  })
})
