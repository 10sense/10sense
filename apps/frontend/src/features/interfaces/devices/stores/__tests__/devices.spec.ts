import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { firstOf } from '../../deviceRecords'
import { useBridgeStore } from '../bridge'
import { useLoopbackStore } from '../loopback'
import { useVlanStore } from '../vlan'

const option = (value: string, selected = 0) => ({ value, selected })

describe('Virtual device stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('reads VLANs with their parent names', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'a',
          vlanif: 'vlan01 [LAB]',
          if: 'vtnet0',
          '%if': 'vtnet0 [WAN]',
          tag: '80',
          descr: 'Lab',
        },
      ],
    })
    const { list } = useVlanStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/interfaces/vlan_settings/search_item')
    expect(list.rows).toEqual([
      { id: 'a', device: 'vlan01 [LAB]', parent: 'vtnet0 [WAN]', tag: '80', description: 'Lab' },
    ])
  })

  it('names loopbacks and bridge members as upstream shows them', async () => {
    api.postSearch.mockResolvedValueOnce({
      rows: [{ uuid: 'l', deviceId: '3', description: 'svc' }],
    })
    api.postSearch.mockResolvedValueOnce({
      rows: [
        { uuid: 'b', bridgeif: 'bridge0', members: 'lan,opt1', '%members': 'LAN,DMZ', descr: '' },
      ],
    })
    const loopback = useLoopbackStore()
    const bridge = useBridgeStore()
    await loopback.list.load()
    await bridge.list.load()
    expect(loopback.list.rows[0]?.device).toBe('lo3')
    expect(bridge.list.rows[0]?.members).toEqual(['LAN', 'DMZ'])
  })

  it('adds a VLAN without a device name, and marks it pending', async () => {
    api.getJson.mockResolvedValue({
      vlan: {
        vlanif: '',
        if: { vtnet0: option('vtnet0', 1) },
        tag: '',
        pcp: { 0: option('Best Effort', 1) },
        proto: { '': option('Automatic', 1) },
        descr: '',
      },
    })
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'n' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useVlanStore()
    await store.editor.open(undefined)
    await store.editor.save({ ...store.editor.detail!.form, tag: '80' })
    expect(api.postJson).toHaveBeenCalledWith('/interfaces/vlan_settings/add_item', {
      vlan: expect.objectContaining({ vlanif: '', if: 'vtnet0', tag: '80' }),
    })
    expect(store.apply.pending).toBe(true)
  })

  it('shows the device number, but neither writes nor requires it', async () => {
    api.getJson.mockResolvedValue({ loopback: { deviceId: '4', description: '' } })
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'n' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useLoopbackStore()
    await store.editor.open(undefined)
    expect(store.editor.detail?.form.deviceId).toBe('4')
    await store.editor.save({ deviceId: '', description: 'svc' })
    expect(api.postJson).toHaveBeenCalledWith('/interfaces/loopback_settings/add_item', {
      loopback: { description: 'svc' },
    })
  })

  it('removes a device by uuid', async () => {
    api.postJson.mockResolvedValue({ result: 'deleted' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useLoopbackStore()
    store.removal.attach()
    await store.removal.run('l', 'lo3')
    expect(api.postJson).toHaveBeenCalledWith(
      '/interfaces/loopback_settings/del_item/{uuids}',
      {},
      { uuids: 'l' }
    )
  })

  it('names a record by its first value with text', () => {
    expect(firstOf('', 'lagg0', ['igb0'])).toBe('lagg0')
    expect(firstOf('', '', ['igb0', 'igb1'])).toBe('igb0, igb1')
    expect(firstOf('uplink', 'lagg0')).toBe('uplink')
  })

  it('leaves the device name to the firewall when checking a new VLAN', async () => {
    api.getJson.mockResolvedValue({
      vlan: { vlanif: '', if: {}, tag: '', pcp: {}, proto: {}, descr: '' },
    })
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: {
        'vlan.vlanif': ['A value is required.', 'The device name prefix "vlan" is required.'],
        'vlan.tag': 'A value is required.',
      },
    })
    const { editor } = useVlanStore()
    await editor.open(undefined)
    expect(await editor.verify!(editor.detail!.form)).toEqual({ tag: 'A value is required.' })
    expect(api.postJson).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { vlan: expect.objectContaining({ vlanif: '' }) },
      { module: 'interfaces', controller: 'vlan_settings', path: 'vlan' }
    )
    // A name the user typed is the firewall's to judge.
    expect(await editor.verify!({ ...editor.detail!.form, vlanif: 'x' })).toHaveProperty('vlanif')
  })
})
