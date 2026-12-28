import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { msg } from '@shared/i18n/message'
import { getJson, postJson, postSearch } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { rendersAs } from '@/tests/messages'
import { saveText } from '@/lib/download'
import { useCaptivePortalServiceStore } from '../service'
import { useCaptivePortalSessionsStore } from '../sessions'
import { useCaptivePortalTemplatesStore } from '../templates'
import { useCaptivePortalVouchersStore, vouchersCsv } from '../vouchers'
import { useCaptivePortalZonesStore } from '../zones'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))
const get = vi.mocked(getJson)
const post = vi.mocked(postJson)
const search = vi.mocked(postSearch)
const save = vi.mocked(saveText)

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  get.mockReset()
  post.mockReset()
  search.mockReset()
  save.mockReset()
})

const zone = (extra: Record<string, unknown> = {}) => ({
  uuid: 'z1',
  enabled: '1',
  zoneid: '0',
  interfaces: 'lan,opt1',
  '%interfaces': 'LAN, IoT',
  authservers: 'Vouchers',
  '%authservers': 'Vouchers',
  template: '',
  description: 'Guests',
  ...extra,
})

describe('zones', () => {
  it('list interfaces by key and know whether one is enabled', async () => {
    search.mockResolvedValueOnce({
      rows: [zone(), zone({ uuid: 'z2', enabled: '0', zoneid: '1' })],
    })
    const store = useCaptivePortalZonesStore()
    expect(store.anyEnabled).toBe(null)
    await store.list.load()
    expect(store.list.rows[0]).toMatchObject({
      enabled: true,
      interfaces: ['lan', 'opt1'],
      auth: 'Vouchers',
    })
    expect(store.names.get('1')).toBe('Guests')
    expect(store.anyEnabled).toBe(true)
  })

  it('toggle from the list, and wait for an apply', async () => {
    search.mockResolvedValue({ rows: [zone()] })
    const store = useCaptivePortalZonesStore()
    post.mockResolvedValueOnce({ result: 'failed' })
    expect(await store.toggle.run('z1', false, 'Guests')).toBe(false)
    post.mockResolvedValueOnce({ result: 'Disabled', changed: true })
    expect(await store.toggle.run('z1', false, 'Guests')).toBe(true)
    expect(post).toHaveBeenLastCalledWith(
      '/captiveportal/settings/toggle_zone/{uuid}/{enabled}',
      {},
      { uuid: 'z1', enabled: '0' }
    )
    expect(useCaptivePortalServiceStore().apply.pending).toBe(true)
  })

  it('ask the firewall to check a new zone', async () => {
    get.mockResolvedValueOnce({
      zone: {
        description: '',
        idletimeout: '0',
        corsPolicy: { any: { value: 'Any', selected: 1 } },
      },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'zone.description': 'A value is required.' },
    })
    const { editor } = useCaptivePortalZonesStore()
    await editor.open()
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      description: 'A value is required.',
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { zone: expect.objectContaining({ description: '', corsPolicy: 'any' }) },
      { module: 'captiveportal', controller: 'settings', path: 'zones.zone' }
    )
  })

  it('wait for an apply once removed, unless refused', async () => {
    search.mockResolvedValue({ rows: [] })
    post.mockResolvedValueOnce({ result: 'failed' })
    const store = useCaptivePortalZonesStore()
    const service = useCaptivePortalServiceStore()
    expect(await store.removal.run('z1', 'Guests')).toBe(false)
    expect(service.apply.pending).toBe(false)
    post.mockResolvedValueOnce({ result: 'deleted' })
    expect(await store.removal.run('z1', 'Guests')).toBe(true)
    expect(service.apply.pending).toBe(true)
  })
})

describe('sessions', () => {
  it('read times in milliseconds, and disconnect a client', async () => {
    search.mockResolvedValue({
      rows: [
        {
          sessionId: 'dK3sVh0Zq1',
          zoneid: 0,
          userName: null,
          authenticated_via: '---ip---',
          ipAddress: '10.11.80.21',
          ipAddresses: ['10.11.80.21', 'fd00::21'],
          macAddress: 'bc:24:11:00:80:21',
          startTime: 1_800_000_000.5,
          last_accessed: 1_800_000_100,
          bytes_in: 4096,
          bytes_out: 1024,
        },
      ],
    })
    const store = useCaptivePortalSessionsStore()
    await store.list.load()
    expect(store.list.rows[0]).toMatchObject({
      id: 'dK3sVh0Zq1',
      zoneid: '0',
      user: '',
      since: 1_800_000_000_500,
      ips: ['10.11.80.21', 'fd00::21'],
    })
    post.mockResolvedValueOnce({ terminateCause: 'UNKNOWN' })
    expect(await store.disconnect.run('dK3sVh0Zq1', '10.11.80.21')).toBe(false)
    post.mockResolvedValueOnce({ terminateCause: 'Admin-Reset' })
    expect(await store.disconnect.run('dK3sVh0Zq1', '10.11.80.21')).toBe(true)
    expect(post).toHaveBeenLastCalledWith('/captiveportal/session/disconnect', {
      sessionId: 'dK3sVh0Zq1',
    })
  })
})

describe('vouchers', () => {
  const voucher = (username: string, state: string, starttime = 1_800_000_000) => ({
    username,
    validity: 3600,
    expirytime: 0,
    starttime,
    endtime: starttime + 3600,
    state,
    vouchergroup: 'x',
  })

  it('list every group of the first voucher server', async () => {
    get.mockImplementation(async (path, params) => {
      if (path === '/captiveportal/voucher/list_providers') return ['Vouchers']
      if (path === '/captiveportal/voucher/list_voucher_groups/{provider}') return ['A', 'B']
      return params?.group === 'A' ? [voucher('V1', 'unused')] : [voucher('V2', 'valid')]
    })
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    expect(store.provider).toBe('Vouchers')
    expect(store.groups).toEqual(['A', 'B'])
    // An unused voucher has no start, whatever upstream fills in.
    expect(store.list.rows).toMatchObject([
      { id: 'V1', group: 'A', state: 'unused', from: 0, to: 0, expires: 0 },
      { id: 'V2', group: 'B', state: 'valid', from: 1_800_000_000_000 },
    ])
  })

  it('are not known, rather than none, when the voucher servers did not load', async () => {
    get.mockRejectedValue(new Error('network'))
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    expect(store.providers.error).not.toBeNull()
    expect(store.list).toMatchObject({ empty: null, loaded: false })
    expect(store.list.error).toEqual([
      msg('services.captive_portal.vouchers.errors.providers'),
      msg('errors.cause.unexpected'),
    ])
  })

  it('ask for the voucher servers at every load', async () => {
    let servers: unknown = []
    get.mockImplementation(async (path) => (path.includes('list_providers') ? servers : []))
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    expect(store.provider).toBe('')
    servers = ['Vouchers']
    await store.list.load()
    expect(store.provider).toBe('Vouchers')
    // An answer that is no list of names is a failure, not "no voucher server".
    servers = { status: 'error' }
    await store.list.load()
    expect(store.providers.error).not.toBeNull()
    expect(store.list.error).toEqual(store.providers.error)
  })

  it('take a voucher server whose name is a number', async () => {
    get.mockImplementation(async (path) => (path.includes('list_providers') ? [123] : []))
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    expect(store.provider).toBe('123')
  })

  it('are refused when the voucher servers are', async () => {
    get.mockRejectedValue(httpError(403))
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    expect(store.list.error).toEqual(store.providers.error)
  })

  it('are acted on at the server they were listed from, whatever the servers are by now', async () => {
    let servers = ['A', 'B']
    get.mockImplementation(async (path) => {
      if (path.includes('list_providers')) return servers
      return path.includes('list_voucher_groups') ? ['Guests'] : [voucher('V1', 'valid')]
    })
    const store = useCaptivePortalVouchersStore()
    await store.list.load()
    // A is gone, and the vouchers of B have not come yet.
    servers = ['B']
    await store.providers.load()
    expect(store.provider).toBe('B')
    expect(store.listed).toBe('A')
    post.mockRejectedValue(new Error('gone'))
    await store.expire.run('V1')
    await store.dropGroup.run('Guests')
    await store.dropExpired.run('Guests', store.listed)
    await store.expireMany.run(['V1'])
    expect(post.mock.calls.map(([, , params]) => params?.provider)).toEqual(['A', 'A', 'A', 'A'])
    // It read the list again.
    expect(store.listed).toBe('B')
  })

  it('save the passwords of new vouchers as CSV', async () => {
    const request = { server: 'Vouchers', count: 1, validity: 3600, expiresIn: 0, group: 'Fair' }
    get.mockResolvedValueOnce(['Vouchers'])
    const store = useCaptivePortalVouchersStore()
    await store.providers.load()
    get.mockResolvedValue([])
    post.mockResolvedValueOnce([
      { username: 'V1', password: 'p"w', vouchergroup: 'Fair', validity: 3600, expirytime: 0 },
    ])
    expect(await store.generate.run(request)).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/captiveportal/voucher/generate_vouchers/{provider}',
      { count: 1, validity: 3600, expirytime: 0, vouchergroup: 'Fair' },
      { provider: 'Vouchers' }
    )
    expect(save).toHaveBeenCalledWith(
      'username,password,vouchergroup,expirytime,validity\n"V1","p""w","Fair","0","3600"\n',
      'fair.csv'
    )
    post.mockResolvedValueOnce({ status: 'error' })
    expect(await store.generate.run(request)).toBe(false)
  })

  it.each<[string, unknown, string]>([
    ['refuses', { status: 'error' }, 'Could not create the vouchers.'],
    ['creates none', [], 'Could not create the vouchers.'],
    ...[{}, { status: 'ok' }, '<html></html>', null, [{ username: 'V1' }]].map(
      (answer): [string, unknown, string] => [
        `answers ${JSON.stringify(answer)}`,
        answer,
        'Could not create the vouchers. The firewall sent an unexpected answer.',
      ]
    ),
  ])('say why they were not created when the firewall %s', async (_, answer, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    post.mockResolvedValueOnce(answer)
    const store = useCaptivePortalVouchersStore()
    const request = { server: 'Vouchers', count: 1, validity: 3600, expiresIn: 0, group: 'Fair' }
    expect(await store.generate.run(request)).toBe(false)
    expect(store.generate.error).toEqual(rendersAs(message))
    expect(save).not.toHaveBeenCalled()
  })

  it('are created to expire a while from now, to which the firewall adds the time itself', async () => {
    get.mockResolvedValue([])
    post.mockResolvedValue([])
    const request = { server: 'Vouchers', count: 1, validity: 3600, group: 'Fair' }
    await useCaptivePortalVouchersStore().generate.run({ ...request, expiresIn: 86_400 })
    expect(post.mock.calls[0]?.[1]).toMatchObject({ expirytime: 86_400 })
  })

  it('expire several vouchers, and stop at a refusal', async () => {
    get.mockResolvedValueOnce(['Vouchers'])
    const store = useCaptivePortalVouchersStore()
    await store.providers.load()
    get.mockResolvedValue([])
    post.mockResolvedValueOnce({ status: 'ok' }).mockResolvedValueOnce({ status: 'error' })
    expect(await store.expireMany.run(['V1', 'V2', 'V3'])).toBe(false)
    expect(post).toHaveBeenCalledTimes(2)
    post.mockResolvedValue({ status: 'ok' })
    expect(await store.expireMany.run(['V1', 'V2'])).toBe(true)
  })

  it('write CSV as upstream does', () => {
    expect(vouchersCsv([])).toBe('username,password,vouchergroup,expirytime,validity\n')
  })
})

describe('templates', () => {
  it('upload a zip as base64, and show what the firewall refused', async () => {
    search.mockResolvedValue({ rows: [] })
    const store = useCaptivePortalTemplatesStore()
    post.mockResolvedValueOnce({ name: 'Fair', error: 'invalid zip' })
    const file = new Blob([new Uint8Array([80, 75, 3, 4])])
    expect(await store.save.run({ name: 'Fair', file })).toBe(false)
    expect(post).toHaveBeenLastCalledWith('/captiveportal/template/save_template', {
      name: 'Fair',
      content: 'UEsDBA==',
    })
    post.mockResolvedValueOnce({ name: 'Fair' })
    expect(await store.save.run({ id: 't1', name: 'Fair' })).toBe(true)
    expect(post).toHaveBeenLastCalledWith('/captiveportal/template/save_template', {
      name: 'Fair',
      content: '',
      uuid: 't1',
    })
    expect(useCaptivePortalServiceStore().apply.pending).toBe(true)
  })

  it('know which zones use them', async () => {
    search.mockResolvedValueOnce({ rows: [zone({ template: 't1' })] })
    const store = useCaptivePortalTemplatesStore()
    const { list: zones } = useCaptivePortalZonesStore()
    expect(store.usedBy).toBeNull()
    await zones.load()
    expect(store.usedBy?.get('t1')).toEqual(['Guests'])
    search.mockRejectedValueOnce(new Error('no answer'))
    await zones.load()
    expect(store.usedBy).toBeNull()
  })
})
