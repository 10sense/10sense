import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useVipStore } from '../vip'
import { usePfsyncStore } from '../pfsync'
import { useVipStatusStore } from '../vipStatus'

const newVip = {
  vip: {
    interface: { lan: { value: 'lan1', selected: 0 }, wan: { value: 'WAN', selected: 0 } },
    mode: {
      ipalias: { value: 'IP Alias', selected: 1 },
      carp: { value: 'CARP', selected: 0 },
      proxyarp: { value: 'Proxy ARP', selected: 0 },
    },
    gateway: '',
    noexpand: '0',
    nobind: '0',
    password: '',
    vhid: '',
    advbase: '1',
    advskew: '0',
    peer: '',
    peer6: '',
    nosync: '0',
    address: '',
    vhid_txt: '',
    descr: '',
    network: '',
  },
}

describe('Virtual IP stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('lists addresses with the names of their mode and interface', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'a',
          address: '10.0.0.2/24',
          mode: 'carp',
          '%mode': 'CARP',
          interface: 'lan',
          '%interface': 'lan1',
          descr: 'Gateway',
        },
      ],
    })
    const { list } = useVipStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'a',
        address: '10.0.0.2/24',
        type: 'CARP',
        interfaceName: 'lan1',
        description: 'Gateway',
      },
    ])
  })

  it('adds an address as one network field, without the computed columns', async () => {
    api.getJson.mockResolvedValue(newVip)
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'n' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useVipStore()
    await store.editor.open(undefined)
    await store.editor.save({
      ...store.editor.detail!.form,
      interface: 'lan',
      network: '10.0.0.2/24',
    })
    const [path, body] = api.postJson.mock.calls[0]!
    expect(path).toBe('/interfaces/vip_settings/add_item')
    expect(body.vip).toMatchObject({ interface: 'lan', mode: 'ipalias', network: '10.0.0.2/24' })
    expect(body.vip).not.toHaveProperty('address')
    expect(body.vip).not.toHaveProperty('vhid_txt')
    expect(store.apply.pending).toBe(true)
  })

  it('checks the network as the subnet and bits of the model, and answers on the network', async () => {
    api.getJson.mockResolvedValue(newVip)
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: {
        'vip.subnet': 'A valid network subnet is required.',
        'vip.interface': 'A value is required.',
      },
    })
    const { editor } = useVipStore()
    await editor.open(undefined)
    expect(await editor.verify!({ ...editor.detail!.form, network: '10.0.0.2/40' })).toEqual({
      network: 'A valid network subnet is required.',
      interface: 'A value is required.',
    })
    const [path, body, params] = api.postJson.mock.calls[0]!
    expect(path).toBe('/tensense/model/validate/{module}/{controller}/{path}')
    expect(params).toEqual({ module: 'interfaces', controller: 'vip_settings', path: 'vip' })
    expect(body.vip).toMatchObject({ subnet: '10.0.0.2', subnet_bits: '40' })
    expect(body.vip).not.toHaveProperty('network')
  })

  it('offers the first unused VHID', async () => {
    api.getJson.mockResolvedValueOnce({ vhid: 3, status: 'ok' })
    api.getJson.mockResolvedValueOnce({ status: 'not_found' })
    const { unusedVhid } = useVipStore()
    expect(await unusedVhid()).toBe('3')
    expect(await unusedVhid()).toBeNull()
  })

  it('reads the CARP status and why CARP is not running', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          interface: null,
          vhid: '1',
          vhid_txt: '1 (freq. 1/0)',
          subnet: '10.0.0.2',
          status: 'MASTER',
          status_txt: 'MASTER',
        },
      ],
      carp: { demotion: '0', allow: '1', maintenancemode: false, status_msg: '' },
    })
    const store = useVipStatusStore()
    await store.list.load()
    expect(store.list.rows).toEqual([
      {
        id: '1@10.0.0.2',
        interfaceName: '',
        vhid: '1 (freq. 1/0)',
        vhidNumber: '1',
        mode: '',
        address: '10.0.0.2',
        status: 'MASTER',
        statusText: 'MASTER',
      },
    ])
    expect(store.message).toBe('')
    expect(store.carp).toEqual({ allowed: true, maintenance: false, demotion: '0' })
  })

  it('allows CARP explicitly', async () => {
    api.postJson.mockResolvedValue({ status: 'ok', action: 'enable' })
    api.postSearch.mockResolvedValue({
      rows: [],
      carp: { demotion: '0', allow: '1', maintenancemode: false, status_msg: '' },
    })
    const store = useVipStatusStore()
    expect(await store.change.run('allowed', true)).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/diagnostics/interface/carp_status/{status}',
      {},
      { status: 'enable' }
    )
    expect(store.carp?.allowed).toBe(true)
  })

  it('toggles maintenance mode only when it differs from the switch', async () => {
    api.postJson.mockResolvedValue({ status: 'ok', action: 'enter_maintenance' })
    const off = { rows: [], carp: { demotion: '0', allow: '1', maintenancemode: false } }
    const on = { rows: [], carp: { demotion: '240', allow: '1', maintenancemode: true } }
    api.postSearch.mockResolvedValueOnce(off).mockResolvedValueOnce(on)
    const store = useVipStatusStore()
    expect(await store.change.run('maintenance', true)).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/diagnostics/interface/carp_status/{status}',
      {},
      { status: 'maintenance' }
    )
    expect(store.carp).toEqual({ allowed: true, maintenance: true, demotion: '240' })

    // Already on, e.g. changed elsewhere since: nothing to toggle.
    api.postJson.mockClear()
    api.postSearch.mockResolvedValue(on)
    expect(await store.change.run('maintenance', true)).toBe(true)
    expect(api.postJson).not.toHaveBeenCalled()
  })

  it('fails a CARP change the firewall refuses', async () => {
    api.postJson.mockResolvedValue({ message: 'error' })
    const store = useVipStatusStore()
    expect(await store.change.run('allowed', false)).toBe(false)
    expect(api.postSearch).not.toHaveBeenCalled()
  })

  it('reads the line break of the firewall message as a space', async () => {
    api.postSearch.mockResolvedValue({
      rows: [],
      carp: {
        demotion: '240',
        allow: '1',
        maintenancemode: false,
        status_msg: 'This unit has been demoted.<br />Check link status.',
      },
    })
    const store = useVipStatusStore()
    await store.list.load()
    expect(store.message).toBe('This unit has been demoted. Check link status.')
  })

  it('lists the pfsync nodes and marks this one', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        { creatorid: 'f69e755e', this: 1 },
        { creatorid: '0a1b2c3d', this: 0 },
      ],
    })
    const { list } = usePfsyncStore()
    await list.load()
    expect(list.rows).toEqual([
      { hostId: 'f69e755e', self: true },
      { hostId: '0a1b2c3d', self: false },
    ])
  })
})
