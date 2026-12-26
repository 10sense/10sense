import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { useKeaServiceStore } from '../../../stores/service'
import { useKeaLeases4Store } from '../leases'
import { useKeaReservations4Store } from '../reservations'
import { useKeaDhcpv4SettingsStore } from '../settings'
import { useKeaSubnets4Store } from '../subnets'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
const get = vi.mocked(getJson)
const post = vi.mocked(postJson)
const search = vi.mocked(postSearch)

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  get.mockReset()
  post.mockReset()
  search.mockReset()
})

const lease = (extra: Record<string, unknown> = {}) => ({
  address: '10.0.0.10',
  hwaddr: 'bc:24:11:00:00:10',
  mac_info: 'Proxmox',
  client_id: '',
  valid_lifetime: 4000,
  expire: 1_800_004_000,
  hostname: 'nas',
  state: 0,
  if_descr: 'LAN',
  subnet_uuid: 'subnet-1',
  is_reserved: [],
  ...extra,
})

describe('leases', () => {
  it('reads when they started, their state and how a reservation finds them', async () => {
    search.mockResolvedValueOnce({
      rows: [lease(), lease({ address: '10.0.0.11', state: 3, is_reserved: ['client_id'] })],
    })
    const store = useKeaLeases4Store()
    await store.list.load()
    expect(store.isLoaded).toBe(true)
    expect(store.list.rows[0]).toMatchObject({
      id: '10.0.0.10',
      vendor: 'Proxmox',
      start: 1_800_000_000_000,
      expires: 1_800_004_000_000,
      state: 'assigned',
      reserved: false,
      reservedBy: null,
    })
    expect(store.list.rows[1]).toMatchObject({
      state: 'released',
      reserved: true,
      reservedBy: 'client_id',
    })
  })

  it('deletes a lease by its address and reloads them', async () => {
    post.mockResolvedValueOnce({ status: 'ok' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useKeaLeases4Store()
    expect(await store.removal.run('10.0.0.10', 'nas')).toBe(true)
    expect(post).toHaveBeenCalledWith('/kea/leases4/del_lease/{ips}', {}, { ips: '10.0.0.10' })
    expect(search).toHaveBeenCalledWith('/kea/leases4/search')
  })
})

describe('subnets', () => {
  it('lists the pools one by one', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'subnet-1',
          subnet: '10.0.0.0/24',
          pools: '10.0.0.100 - 10.0.0.199\n10.0.0.64/26\n',
          description: 'Office',
        },
      ],
    })
    const { list } = useKeaSubnets4Store()
    await list.load()
    expect(list.rows[0]?.pools).toEqual(['10.0.0.100 - 10.0.0.199', '10.0.0.64/26'])
  })

  it('leaves out the fields this firewall does not have, and marks a save pending', async () => {
    get.mockResolvedValueOnce({
      subnet4: {
        subnet_id: '1',
        subnet: '',
        description: '',
        pools: '',
        option_data_autocollect: '1',
        option_data: { routers: { '': { value: '', selected: 1 } } },
        option: [],
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useKeaSubnets4Store()
    await store.editor.open()
    const form = store.editor.detail!.form
    expect(form).not.toHaveProperty('interface')
    expect(form['option_data.routers']).toEqual([])
    expect(await store.editor.save({ ...form, subnet: '10.0.0.0/24' })).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/kea/dhcpv4/add_subnet',
      expect.objectContaining({
        subnet4: expect.objectContaining({
          subnet: '10.0.0.0/24',
          option_data_autocollect: '1',
          option_data: expect.objectContaining({ routers: '' }),
        }),
      })
    )
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty('subnet4.interface')
    expect(useKeaServiceStore().apply.pending).toBe(true)
  })
})

describe('reservations', () => {
  it('start a new one with the values a lease gives', async () => {
    get.mockResolvedValueOnce({
      reservation: {
        subnet: {
          '': { value: 'None', selected: 1 },
          'subnet-1': { value: '10.0.0.0/24', selected: 0 },
        },
        ip_address: '',
        hw_address: '',
        hostname: '',
      },
    })
    const store = useKeaReservations4Store()
    store.prefill = { subnet: 'subnet-1', ip_address: '10.0.0.10', hw_address: 'bc:24:11:00:00:10' }
    await store.editor.open()
    expect(store.editor.detail!.form).toMatchObject({
      subnet: 'subnet-1',
      ip_address: '10.0.0.10',
      hw_address: 'bc:24:11:00:00:10',
      hostname: '',
    })
    // With its context's values, it can be saved as it opens.
    expect(store.editor.detail?.seeded).toBe(true)
  })

  it('ask the firewall to check one, which also finds an address outside its subnet', async () => {
    get.mockResolvedValueOnce({
      reservation: {
        subnet: { 'subnet-1': { value: '10.0.0.0/24', selected: 1 } },
        ip_address: '10.0.0.10',
        hw_address: 'bc:24:11:00:00:10',
      },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'reservation.ip_address': 'Address not in specified subnet' },
    })
    const store = useKeaReservations4Store()
    await store.editor.open('r-1')
    const form = { ...store.editor.detail!.form, ip_address: '10.9.0.10' }
    expect(await store.editor.verify!(form)).toEqual({
      ip_address: 'Address not in specified subnet',
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { reservation: expect.objectContaining({ subnet: 'subnet-1', ip_address: '10.9.0.10' }) },
      { module: 'kea', controller: 'dhcpv4', path: 'reservations.reservation', uuid: 'r-1' }
    )
  })

  it('name the rows an import refused', async () => {
    post.mockResolvedValueOnce({
      inserted: 1,
      updated: 0,
      validations: [{ sequence: 1, message: 'Invalid MAC address.' }],
    })
    search.mockResolvedValueOnce({ rows: [] })
    const { importCsv } = useKeaReservations4Store()
    expect(await importCsv.run('hw_address,ip_address\n...')).toBe(false)
    expect(search).toHaveBeenCalledWith('/kea/dhcpv4/search_reservation')
  })
})

describe('settings', () => {
  it('tell whether DHCPv4 is on and whether Kea runs on a file kept by hand', async () => {
    get.mockResolvedValueOnce({
      dhcpv4: {
        general: {
          enabled: '0',
          manual_config: '1',
          interfaces: { lan: { value: 'LAN', selected: 1 } },
        },
        lexpire: {},
        ha: {},
      },
    })
    const store = useKeaDhcpv4SettingsStore()
    expect(store.enabled).toBe(null)
    await store.form.load()
    expect(store.enabled).toBe(false)
    expect(store.manual).toBe(true)
    expect(store.form.form?.['general.interfaces']).toEqual(['lan'])
  })

  it('apply once saved, with what else of Kea was pending', async () => {
    get.mockResolvedValueOnce({
      dhcpv4: {
        general: {
          enabled: '1',
          valid_lifetime: '4000',
          dhcp_socket_type: { raw: { value: 'raw', selected: 1 } },
        },
        lexpire: {},
        ha: { max_unacked_clients: '2' },
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    get.mockResolvedValue({ status: 'running' })
    const service = useKeaServiceStore()
    service.apply.mark()
    const { form } = useKeaDhcpv4SettingsStore()
    await form.load()
    expect(await form.save()).toBe(true)
    expect(post).toHaveBeenLastCalledWith('/kea/service/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(service.apply.pending).toBe(false)
  })
})
