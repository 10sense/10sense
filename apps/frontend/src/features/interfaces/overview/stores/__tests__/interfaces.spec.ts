import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 0,
}))
vi.mock('@/lib/api', () => api)

import { assignmentApplies, type Assignment } from '../../assignmentForm'
import { useInterfacesAssignmentStore } from '../assignment'
import { useInterfacesOverviewStore } from '../overview'
import { rendered } from '@/tests/messages'

const option = (value: string, selected = 0) => ({ value, selected })

describe('Interfaces stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists the interfaces as saved, with their running addresses', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'lan',
          identifier: 'lan',
          descr: 'LAN',
          if: 'vtnet1',
          enable: '1',
          pending_action: '',
        },
        {
          uuid: 'opt5',
          identifier: 'opt5',
          descr: '',
          '%descr': 'OPT5',
          if: 'vxlan1',
          enable: '1',
          pending_action: 'update',
        },
      ],
    })
    api.getJson.mockResolvedValue({
      rows: [
        {
          identifier: 'lan',
          description: 'LAN',
          device: 'vtnet1',
          enabled: true,
          addr4: '192.168.1.1/24',
          addr6: '',
        },
        {
          identifier: 'lo0',
          description: 'Loopback',
          device: 'lo0',
          enabled: true,
          addr4: '127.0.0.1/8',
          addr6: '::1/128',
        },
        { identifier: '', description: 'Unassigned Interface', device: 'enc0', addr4: null },
      ],
    })
    const { list } = useInterfacesOverviewStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'lan',
        name: 'LAN',
        device: 'vtnet1',
        enabled: true,
        pending: false,
        editable: true,
        ipv4: '192.168.1.1/24',
        ipv6: '',
      },
      {
        id: 'opt5',
        name: 'OPT5',
        device: 'vxlan1',
        enabled: true,
        pending: true,
        editable: true,
        ipv4: '',
        ipv6: '',
      },
      {
        id: 'lo0',
        name: 'Loopback',
        device: 'lo0',
        enabled: true,
        pending: false,
        editable: false,
        ipv4: '127.0.0.1/8',
        ipv6: '::1/128',
      },
    ])
  })

  it('lists the assignable devices that no interface of the overview has', async () => {
    api.getJson.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/interfaces/assignment/get_item'
          ? {
              interface: {
                if: {
                  vtnet0: option('vtnet0 (bc:24:11:df:b4:14)'),
                  wg0: option('wg0 (WireGuard - test)'),
                  vxlan1: option('vxlan1  (VNI 1)'),
                },
              },
            }
          : { rows: [] }
      )
    )
    api.postSearch.mockResolvedValue({
      rows: [{ uuid: 'wan', identifier: 'wan', if: 'vtnet0', enable: '1', pending_action: '' }],
    })
    const store = useInterfacesAssignmentStore()
    await Promise.all([useInterfacesOverviewStore().list.load(), store.devices.load()])
    expect(api.postSearch).toHaveBeenCalledTimes(1)
    expect(store.unassigned).toEqual([
      { device: 'wg0', details: 'WireGuard - test' },
      { device: 'vxlan1', details: 'VNI 1' },
    ])
  })

  it('assigns the device it was opened for, and marks the change pending', async () => {
    api.getJson.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/interfaces/assignment/get_item'
          ? {
              interface: {
                if: { '': option('', 1), wg0: option('wg0 (WireGuard - test)') },
                disablevlanhwfilter: [option('Enable', 1), option('Disable')],
                'dhcp6-ia-pd-len': { 0: option('64', 1) },
              },
            }
          : { rows: [] }
      )
    )
    api.postSearch.mockResolvedValue({ rows: [] })
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'opt5' })
    const store = useInterfacesAssignmentStore()
    store.device = 'wg0'
    await store.editor.open(undefined)
    expect(store.editor.detail?.form.if).toBe('wg0')
    // With its context's values, it can be saved as it opens.
    expect(store.editor.detail?.seeded).toBe(true)
    await store.editor.save({ ...store.editor.detail!.form, descr: 'tunnel' })
    expect(api.postJson).toHaveBeenCalledWith('/interfaces/assignment/add_item', {
      interface: expect.objectContaining({ if: 'wg0', descr: 'tunnel' }),
    })
    expect(store.apply.pending).toBe(true)
  })

  it('marks changes pending that the firewall has not applied', async () => {
    api.getJson.mockResolvedValue({ status: 'pending' })
    const store = useInterfacesAssignmentStore()
    await store.pending.load()
    expect(api.getJson).toHaveBeenCalledWith('/interfaces/assignment/pending')
    expect(store.apply.pending).toBe(true)
  })

  it('does not take changes that are being applied for pending ones', async () => {
    let applied!: (answer: unknown) => void
    api.postJson.mockReturnValue(new Promise((resolve) => (applied = resolve)))
    api.getJson.mockResolvedValue({ status: 'pending' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const store = useInterfacesAssignmentStore()
    store.apply.mark()
    const applying = store.apply.apply()
    await store.pending.load()
    applied({ status: 'ok' })
    expect(await applying).toMatchObject({ ok: true })
    expect(store.apply.pending).toBe(false)
  })

  it.each([
    ['fails', () => api.getJson.mockRejectedValue(new Error('down'))],
    ['gives a malformed answer', () => api.getJson.mockResolvedValue([])],
  ])('says so and marks nothing when the check for them %s', async (_, answer) => {
    answer()
    const store = useInterfacesAssignmentStore()
    await store.pending.load()
    expect(rendered(store.pending.error)).toContain(
      'Could not check for changes waiting to be applied.'
    )
    expect(store.apply.pending).toBe(false)
  })

  it('applies the fields of the configuration types only', () => {
    const assignment = {
      type4: 'dhcp',
      type6: 'track6',
      hw_settings_overwrite: false,
    } as Assignment
    expect(assignmentApplies.ipaddr(assignment)).toBe(false)
    expect(assignmentApplies.dhcphostname(assignment)).toBe(true)
    expect(assignmentApplies['track6-interface'](assignment)).toBe(true)
    expect(assignmentApplies['prefix-6rd'](assignment)).toBe(false)
    expect(assignmentApplies.disablechecksumoffloading(assignment)).toBe(false)
    expect(
      assignmentApplies.disablevlanhwfilter({ ...assignment, hw_settings_overwrite: true })
    ).toBe(true)
  })

  it('checks an interface by its name', async () => {
    api.getJson.mockResolvedValue({ interface: { descr: 'LAN', mtu: '' } })
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'interface.mtu': 'The MTU must be greater than 576 bytes.' },
    })
    const { editor } = useInterfacesAssignmentStore()
    await editor.open('lan')
    expect(await editor.verify!({ ...editor.detail!.form, mtu: '1' })).toEqual({
      mtu: 'The MTU must be greater than 576 bytes.',
    })
    expect(api.postJson).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { interface: expect.objectContaining({ mtu: '1', descr: 'LAN' }) },
      { module: 'interfaces', controller: 'assignment', path: 'interface', uuid: 'lan' }
    )
  })
})
