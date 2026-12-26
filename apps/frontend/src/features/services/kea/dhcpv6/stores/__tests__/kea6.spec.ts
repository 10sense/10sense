import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { useKeaServiceStore } from '../../../stores/service'
import { useKeaLeases6Store } from '../leases'
import { useKeaPdPoolsStore } from '../pdPools'
import { reservationName, useKeaReservations6Store } from '../reservations'
import { useKeaDhcpv6SettingsStore } from '../settings'
import { subnetName, useKeaSubnets6Store } from '../subnets'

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
  address: '2001:db8:10::1a4',
  prefix_len: 128,
  type: 'IA_NA',
  duid: '00:01:00:01:2e:4a:10:22:bc:24:11:00:01:01',
  iaid: 7340033,
  hwaddr: 'bc:24:11:00:01:01',
  mac_info: 'Proxmox',
  valid_lifetime: 4000,
  expire: 1_800_004_000,
  hostname: 'laptop',
  state: 0,
  if_descr: 'LAN',
  subnet_uuid: 'subnet-1',
  is_reserved: [],
  ...extra,
})

describe('leases', () => {
  it('read addresses and delegated prefixes, and how a reservation finds them', async () => {
    search.mockResolvedValueOnce({
      rows: [
        lease(),
        lease({
          address: '2001:db8:10:f000::',
          prefix_len: 60,
          type: 'IA_PD',
          is_reserved: ['duid'],
        }),
      ],
    })
    const store = useKeaLeases6Store()
    await store.list.load()
    expect(store.isLoaded).toBe(true)
    expect(store.list.rows[0]).toMatchObject({
      id: '2001:db8:10::1a4',
      prefixLength: 128,
      delegated: false,
      iaid: '7340033',
      vendor: 'Proxmox',
      start: 1_800_000_000_000,
      expires: 1_800_004_000_000,
      state: 'assigned',
      reserved: false,
      reservedBy: null,
    })
    expect(store.list.rows[1]).toMatchObject({
      prefixLength: 60,
      delegated: true,
      reserved: true,
      reservedBy: 'duid',
    })
  })

  it('read the suffix of an address in a dynamic subnet, which older firewalls leave out', async () => {
    search.mockResolvedValueOnce({
      rows: [lease({ dynamic_prefix: true, ip_address_suffix: '::1a4' }), lease()],
    })
    const { list } = useKeaLeases6Store()
    await list.load()
    expect(list.rows[0]).toMatchObject({ dynamicPrefix: true, ipSuffix: '::1a4' })
    expect(list.rows[1]).toMatchObject({ dynamicPrefix: false, ipSuffix: '' })
  })

  it('deletes a lease by its address and reloads them', async () => {
    post.mockResolvedValueOnce({ status: 'ok' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useKeaLeases6Store()
    expect(await store.removal.run('2001:db8:10::1a4', 'laptop')).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/kea/leases6/del_lease/{ips}',
      {},
      { ips: '2001:db8:10::1a4' }
    )
    expect(search).toHaveBeenCalledWith('/kea/leases6/search')
  })
})

describe('subnets', () => {
  it('read the interface by name, the pools one by one and a dynamic prefix', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'subnet-1',
          subnet: '2001:db8:10::/64',
          interface: 'lan',
          '%interface': 'LAN',
          dynamic_prefix: '0',
          pools: '2001:db8:10::100 - 2001:db8:10::1ff\n',
          description: 'Office',
        },
        {
          uuid: 'subnet-2',
          subnet: '',
          interface: 'opt1',
          dynamic_prefix: '1',
          pools: '',
          description: 'Guests',
        },
      ],
    })
    const { list } = useKeaSubnets6Store()
    await list.load()
    expect(list.rows[0]).toMatchObject({
      interface: 'LAN',
      dynamicPrefix: false,
      pools: ['2001:db8:10::100 - 2001:db8:10::1ff'],
    })
    expect(list.rows[1]).toMatchObject({ interface: 'opt1', dynamicPrefix: true, pools: [] })
  })

  it('name a subnet of a dynamic prefix by its description', () => {
    expect(subnetName({ subnet: '2001:db8:10::/64', description: 'Office' })).toBe(
      '2001:db8:10::/64'
    )
    expect(subnetName({ subnet: '', description: 'Guests' })).toBe('Guests')
  })

  it('save a new one and mark it pending', async () => {
    get.mockResolvedValueOnce({
      subnet6: {
        subnet_id: '1',
        subnet: '',
        description: '',
        interface: { lan: { value: 'LAN', selected: 0 } },
        dynamic_prefix: '0',
        pools: '',
        option_data_autocollect: '1',
        option_data: { dns_servers: { '': { value: '', selected: 1 } } },
        option: [],
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useKeaSubnets6Store()
    await store.editor.open()
    const form = store.editor.detail!.form
    expect(form['option_data.dns_servers']).toEqual([])
    const saved = { ...form, subnet: '2001:db8:10::/64', interface: 'lan' }
    expect(await store.editor.save(saved)).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/kea/dhcpv6/add_subnet',
      expect.objectContaining({
        subnet6: expect.objectContaining({
          subnet: '2001:db8:10::/64',
          interface: 'lan',
          option_data: expect.objectContaining({ dns_servers: '' }),
        }),
      })
    )
    expect(useKeaServiceStore().apply.pending).toBe(true)
  })

  it.each([
    [true, { dynamic_prefix: '1', subnet: '', pools: '' }],
    [false, { dynamic_prefix: '0', subnet: '2001:db8:10::/64', pools: '2001:db8:10::/80' }],
  ])('send a prefix and pools only without a dynamic prefix (%s)', async (dynamic, sent) => {
    get.mockResolvedValueOnce({
      subnet6: { subnet: '', dynamic_prefix: '0', pools: '', description: 'Guests' },
    })
    post.mockResolvedValueOnce({ result: 'ok' }).mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useKeaSubnets6Store()
    await store.editor.open()
    const form = {
      ...store.editor.detail!.form,
      dynamic_prefix: dynamic,
      subnet: '2001:db8:10::/64',
      pools: '2001:db8:10::/80',
    }
    expect(await store.editor.verify!(form)).toEqual({})
    expect(await store.editor.save(form)).toBe(true)
    expect(post.mock.calls.map(([path]) => path)).toEqual([
      '/tensense/model/validate/{module}/{controller}/{path}',
      '/kea/dhcpv6/add_subnet',
    ])
    for (const [, body] of post.mock.calls) {
      expect(body).toEqual({ subnet6: expect.objectContaining(sent) })
    }
    expect(subnetName(form)).toBe(dynamic ? 'Guests' : '2001:db8:10::/64')
  })

  it.each([
    [true, { dns_servers: '', domain_search: '', v6_dnr: 'kept' }],
    [false, { dns_servers: '2001:db8::53', domain_search: 'example.com', v6_dnr: 'kept' }],
  ])('send DNS options only when not auto collected (%s)', async (collected, option_data) => {
    get.mockResolvedValueOnce({ subnet6: { subnet: '2001:db8:10::/64', option_data: {} } })
    post.mockResolvedValueOnce({ result: 'ok' }).mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const { editor } = useKeaSubnets6Store()
    await editor.open()
    const form = {
      ...editor.detail!.form,
      option_data_autocollect: collected,
      'option_data.dns_servers': ['2001:db8::53'],
      'option_data.domain_search': ['example.com'],
      'option_data.v6_dnr': 'kept',
    }
    await editor.verify!(form)
    expect(await editor.save(form)).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
    for (const [, body] of post.mock.calls) {
      expect(body).toEqual({ subnet6: expect.objectContaining({ option_data }) })
    }
  })

  it("show the firewall's message on a field", async () => {
    get.mockResolvedValueOnce({ subnet6: { subnet: '', dynamic_prefix: '0', pools: 'x' } })
    const pools = 'Invalid pool.'
    post.mockResolvedValueOnce({ result: 'failed', validations: { 'subnet6.pools': pools } })
    const store = useKeaSubnets6Store()
    await store.editor.open()
    expect(await store.editor.verify!(store.editor.detail!.form)).toEqual({ pools })
  })
})

describe('PD pools', () => {
  it('read the subnet by name; a pool without a prefix delegates from a dynamic one', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'pool-1',
          subnet: 'subnet-2',
          '%subnet': 'opt1 ',
          prefix: '',
          prefix_len: '',
          delegated_len: '64',
          description: 'Routers',
        },
      ],
    })
    const { list } = useKeaPdPoolsStore()
    await list.load()
    expect(list.rows[0]).toMatchObject({
      subnetId: 'subnet-2',
      subnet: 'opt1 ',
      prefix: '',
      delegatedLength: '64',
    })
  })

  it.each([
    ['subnet-1', { prefix: '2001:db8:10:f000::', prefix_len: '56', delegated_len: '64' }],
    ['subnet-2', { prefix: '', prefix_len: '', delegated_len: '64' }],
  ])('send a prefix of their own only as %s takes it', async (subnet, sent) => {
    search.mockResolvedValueOnce({
      rows: [
        { uuid: 'subnet-1', subnet: '2001:db8:10::/64', dynamic_prefix: '0' },
        { uuid: 'subnet-2', subnet: '', dynamic_prefix: '1' },
      ],
    })
    await useKeaSubnets6Store().list.load()
    get.mockResolvedValueOnce({ pd_pool: { delegated_len: '64', description: 'Routers' } })
    post.mockResolvedValueOnce({ result: 'ok' }).mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const mark = vi.spyOn(useKeaServiceStore().apply, 'mark')
    const { editor } = useKeaPdPoolsStore()
    await editor.open()
    const form = {
      ...editor.detail!.form,
      subnet,
      prefix: '2001:db8:10:f000::',
      prefix_len: '56',
    }
    await editor.verify!(form)
    expect(await editor.save(form)).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
    for (const [, body] of post.mock.calls) {
      expect(body).toEqual({ pd_pool: expect.objectContaining({ subnet, ...sent }) })
    }
    expect(JSON.stringify(mark.mock.calls)).toContain(`"name":"${sent.prefix || 'Routers'}"`)
  })

  it('remove one and mark it pending', async () => {
    post.mockResolvedValueOnce({ result: 'deleted' })
    search.mockResolvedValueOnce({ rows: [] })
    const { removal } = useKeaPdPoolsStore()
    expect(await removal.run('pool-1', 'Routers')).toBe(true)
    expect(post).toHaveBeenCalledWith('/kea/dhcpv6/del_pd_pool/{uuid}', {}, { uuid: 'pool-1' })
    expect(useKeaServiceStore().apply.pending).toBe(true)
  })
})

describe('reservations', () => {
  it('start a new one with the prefix and DUID a lease gives', async () => {
    get.mockResolvedValueOnce({
      reservation: {
        subnet: {
          '': { value: 'None', selected: 1 },
          'subnet-1': { value: 'lan 2001:db8:10::/64', selected: 0 },
        },
        ip_address: '',
        prefix: '',
        duid: '',
        hw_address: '',
        hostname: '',
      },
    })
    const store = useKeaReservations6Store()
    store.prefill = {
      subnet: 'subnet-1',
      prefix: '2001:db8:10:f000::/60',
      duid: '00:03:00:01:bc:24:11:00:00:fe',
    }
    await store.editor.open()
    expect(store.editor.detail!.form).toMatchObject({
      subnet: 'subnet-1',
      ip_address: '',
      prefix: '2001:db8:10:f000::/60',
      duid: '00:03:00:01:bc:24:11:00:00:fe',
    })
    // With its context's values, it can be saved as it opens.
    expect(store.editor.detail?.seeded).toBe(true)
  })

  const suffixed = {
    subnet: {
      'subnet-1': { value: 'lan 2001:db8:10::/64', selected: 0 },
      'subnet-2': { value: 'opt1', selected: 1 },
    },
    ip_address: '2001:db8:10::5',
    ip_address_suffix: '::5',
    prefix: '2001:db8:10:f000::/60',
    duid: '00:03:00:01',
  }
  const loadSubnets = () => {
    search.mockResolvedValueOnce({
      rows: [
        { uuid: 'subnet-1', subnet: '2001:db8:10::/64', dynamic_prefix: '0' },
        { uuid: 'subnet-2', subnet: '', dynamic_prefix: '1' },
      ],
    })
    return useKeaSubnets6Store().list.load()
  }

  it.each([
    ['subnet-1', { ip_address: '2001:db8:10::5', ip_address_suffix: '', prefix: suffixed.prefix }],
    ['subnet-2', { ip_address: '', ip_address_suffix: '::5', prefix: '' }],
  ])('send only what %s takes, in the check and the save', async (subnet, sent) => {
    await loadSubnets()
    get.mockResolvedValueOnce({ reservation: suffixed })
    post.mockResolvedValueOnce({ result: 'ok' }).mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const { editor } = useKeaReservations6Store()
    await editor.open('reservation-1')
    const form = { ...editor.detail!.form, subnet }
    await editor.verify!(form)
    expect(await editor.save(form)).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
    for (const [, body] of post.mock.calls) {
      expect(body).toEqual({ reservation: expect.objectContaining({ subnet, ...sent }) })
    }
  })

  it('keep the address in a dynamic subnet when the firewall has no suffix field', async () => {
    await loadSubnets()
    get.mockResolvedValueOnce({ reservation: { ...suffixed, ip_address_suffix: undefined } })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const { editor, refusedFields } = useKeaReservations6Store()
    await editor.open('reservation-1')
    const { form } = editor.detail!
    expect(refusedFields(form)).toEqual([])
    await editor.save(form)
    const { reservation } = post.mock.calls[0]![1] as { reservation: Record<string, unknown> }
    expect(reservation.ip_address).toBe('2001:db8:10::5')
    expect(reservation).not.toHaveProperty('ip_address_suffix')
  })

  it('go by the suffix while the subnets load', () => {
    const { refusedFields } = useKeaReservations6Store()
    const form = { subnet: 'subnet-2', ip_address_suffix: '::5' }
    expect(refusedFields(form)).toEqual(['ip_address', 'prefix'])
    expect(refusedFields({ ...form, ip_address_suffix: '' })).toEqual(['ip_address_suffix'])
  })

  it('blank nothing when the subnets failed to load', async () => {
    search.mockRejectedValueOnce(new Error('down'))
    await useKeaSubnets6Store().list.load()
    const { refusedFields } = useKeaReservations6Store()
    expect(refusedFields({ subnet: 'subnet-2', ip_address_suffix: '' })).toEqual([])
    expect(refusedFields({ subnet: '', ip_address_suffix: '' })).toEqual(['ip_address_suffix'])
  })

  it('are named by hostname, else address, prefix or DUID', () => {
    expect(reservationName({ hostname: '', ip_address: '', prefix: '2001:db8::/56' })).toBe(
      '2001:db8::/56'
    )
    expect(reservationName({ ip_address: '', ip_address_suffix: '::5', duid: '00:03' })).toBe('::5')
    expect(reservationName({ duid: '00:03:00:01' })).toBe('00:03:00:01')
  })

  it('name the rows an import refused', async () => {
    post.mockResolvedValueOnce({
      inserted: 1,
      updated: 0,
      validations: [{ sequence: 1, message: 'Invalid DUID.' }],
    })
    search.mockResolvedValueOnce({ rows: [] })
    const { importCsv } = useKeaReservations6Store()
    expect(await importCsv.run('duid,ip_address\n...')).toBe(false)
    expect(post).toHaveBeenCalledWith('/kea/dhcpv6/upload_reservations', {
      payload: 'duid,ip_address\n...',
    })
    expect(search).toHaveBeenCalledWith('/kea/dhcpv6/search_reservation')
  })
})

describe('settings', () => {
  it('tell whether DHCPv6 is on and whether Kea runs on a file kept by hand', async () => {
    get.mockResolvedValueOnce({
      dhcpv6: {
        general: {
          enabled: '0',
          manual_config: '1',
          interfaces: { lan: { value: 'LAN', selected: 1 } },
          mac_sources: {
            duid: { value: 'duid', selected: 1 },
            'ipv6-link-local': { value: 'ipv6-link-local', selected: 0 },
          },
        },
        lexpire: {},
        ha: {},
      },
    })
    const store = useKeaDhcpv6SettingsStore()
    expect(store.enabled).toBe(null)
    await store.form.load()
    expect(store.enabled).toBe(false)
    expect(store.manual).toBe(true)
    expect(store.form.form?.['general.interfaces']).toEqual(['lan'])
    expect(store.form.form?.['general.mac_sources']).toEqual(['duid'])
  })

  it('apply once saved, with what else of Kea was pending', async () => {
    get.mockResolvedValueOnce({
      dhcpv6: {
        general: {
          enabled: '1',
          valid_lifetime: '4000',
          mac_sources: { duid: { value: 'duid', selected: 1 } },
        },
        lexpire: {},
        ha: { max_unacked_clients: '2' },
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    get.mockResolvedValue({ status: 'running' })
    const service = useKeaServiceStore()
    service.apply.mark()
    const { form } = useKeaDhcpv6SettingsStore()
    await form.load()
    expect(await form.save()).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/kea/dhcpv6/set',
      expect.objectContaining({ dhcpv6: expect.anything() })
    )
    expect(post).toHaveBeenLastCalledWith('/kea/service/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(service.apply.pending).toBe(false)
  })
})
