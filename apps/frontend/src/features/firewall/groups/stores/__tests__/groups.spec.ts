import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useGroupsStore } from '../groups'

describe('interface groups store', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b',
          ifname: 'lans',
          members: 'LAN, OPT1',
          sequence: '5',
          nogroup: '0',
          descr: 'Inside',
        },
        {
          uuid: 'openvpn',
          ifname: 'openvpn',
          members: '',
          sequence: '10',
          nogroup: '',
          descr: 'OpenVPN (Group)',
        },
      ],
    })
  })

  it('lists the groups; the built-in ones are keyed by name', async () => {
    const { list } = useGroupsStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/group/search_item')
    expect(list.rows).toEqual([
      {
        id: '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b',
        name: 'lans',
        members: 'LAN, OPT1',
        sequence: '5',
        description: 'Inside',
        builtIn: false,
      },
      {
        id: 'openvpn',
        name: 'openvpn',
        members: '',
        sequence: '10',
        description: 'OpenVPN (Group)',
        builtIn: true,
      },
    ])
  })

  it('checks a group against its model, with its members as a list', async () => {
    api.getJson.mockResolvedValue({
      group: {
        ifname: 'lans',
        members: {
          lan: { value: 'LAN', selected: 1 },
          opt1: { value: 'OPT1', selected: 0 },
        },
        sequence: '0',
        nogroup: '0',
        descr: '',
      },
    })
    const { editor } = useGroupsStore()
    await editor.open('g1')
    expect(api.getJson).toHaveBeenCalledWith('/firewall/group/get_item/{uuid}', { uuid: 'g1' })
    expect(editor.detail!.options.members).toEqual([
      { value: 'lan', label: 'LAN' },
      { value: 'opt1', label: 'OPT1' },
    ])
    api.postJson.mockResolvedValueOnce({ result: 'ok' })
    await editor.verify!({ ...editor.detail!.form, members: ['lan', 'opt1'] })
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { group: { ifname: 'lans', members: 'lan,opt1', sequence: '0', nogroup: '0', descr: '' } },
      { module: 'firewall', controller: 'group', path: 'ifgroupentry', uuid: 'g1' }
    )
  })

  it('leaves a removal to apply, which registers the interfaces again', async () => {
    const { apply, removal } = useGroupsStore()
    api.postJson.mockResolvedValueOnce({ result: 'deleted' })
    await removal.run('g1', 'lans')
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/group/del_item/{uuids}',
      {},
      { uuids: 'g1' }
    )
    expect(apply.pending).toBe(true)

    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/group/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(apply.pending).toBe(false)
  })
})
