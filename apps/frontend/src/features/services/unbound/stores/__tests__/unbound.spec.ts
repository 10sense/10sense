import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import { useUnboundBlocklistsStore } from '../blocklists'
import { useUnboundAliasesStore } from '../aliases'
import { useUnboundOverridesStore } from '../overrides'
import { useUnboundServiceStore } from '../service'
import { useUnboundSettingsStore } from '../settings'
import { useUnboundStatisticsStore } from '../statistics'
import { useUnboundTesterStore } from '../tester'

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

const override = (rr: string, extra: Record<string, unknown> = {}) => ({
  uuid: `id-${rr}`,
  enabled: '1',
  hostname: 'nas',
  domain: 'lab.example',
  rr,
  mxprio: '',
  mx: '',
  server: '10.0.0.2',
  txtdata: '',
  ttl: '',
  description: '',
  ...extra,
})

describe('blocklists', () => {
  it('are current once loaded for the page, and not while an earlier visit is all there is', async () => {
    const store = useUnboundBlocklistsStore()
    search.mockResolvedValueOnce({ rows: [] })
    await store.load()
    expect(store.isCurrent).toBe(true)

    // The page is opened again, and once more before that load has ended.
    const answers: ((value: unknown) => void)[] = []
    search.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    const loads = [store.load(), store.load()]
    expect(store.isCurrent).toBe(false)
    answers[0]!({ rows: [] })
    await loads[0]
    expect(store.isCurrent).toBe(false)
    answers[1]!({ rows: [] })
    await loads[1]
    expect(store.isCurrent).toBe(true)

    search.mockRejectedValueOnce(new Error('network'))
    await store.load()
    expect(store.isCurrent).toBe(false)
  })
})

describe('host overrides', () => {
  it('shows each record type by its own value', async () => {
    search.mockResolvedValueOnce({
      rows: [
        override('A'),
        override('MX', { mx: 'mail.lab.example', mxprio: '10' }),
        override('TXT', { txtdata: 'v=spf1 -all' }),
      ],
    })
    const { list } = useUnboundOverridesStore()
    await list.load()
    expect(list.rows.map(({ type, value, priority }) => [type, value, priority])).toEqual([
      ['A', '10.0.0.2', ''],
      ['MX', 'mail.lab.example', '10'],
      ['TXT', 'v=spf1 -all', ''],
    ])
  })

  it('posts the record field by field and marks the change pending', async () => {
    get.mockResolvedValueOnce({
      host: {
        enabled: '1',
        hostname: '',
        domain: '',
        rr: { A: { value: 'A', selected: 1 }, MX: { value: 'MX', selected: 0 } },
        server: '',
        addptr: '1',
        aliases: { '': { value: '', selected: 1 } },
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useUnboundOverridesStore()
    await store.editor.open()
    const form = {
      ...store.editor.detail!.form,
      hostname: 'nas',
      domain: 'lab.example',
      server: '10.0.0.2',
    }
    expect(await store.editor.save({ ...form, aliases: ['files.lab.example'] })).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/unbound/settings/add_host_override',
      expect.objectContaining({
        host: expect.objectContaining({ hostname: 'nas', rr: 'A', aliases: 'files.lab.example' }),
      })
    )
    expect(useUnboundServiceStore().apply.pending).toBe(true)
  })

  it('maps the validations to the fields', async () => {
    get.mockResolvedValueOnce({
      host: {
        hostname: 'nas',
        domain: 'lab.example',
        rr: { A: { value: 'A', selected: 1 } },
        server: '10.0.0.2',
      },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'host.domain': 'A valid domain must be specified.' },
    })
    const { editor } = useUnboundOverridesStore()
    await editor.open('abc')
    expect(await editor.save(editor.detail!.form)).toBe(false)
    expect(editor.validations).toEqual({ domain: 'A valid domain must be specified.' })
  })

  it('asks the firewall to check one, with the fields its record type needs', async () => {
    get.mockResolvedValueOnce({
      host: { hostname: 'nas', domain: 'lan', rr: { MX: { value: 'MX', selected: 1 } }, mx: '' },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: {
        'host.mxprio': 'The field MX Priority is required.',
        'host.mx': 'The field MX Host is required.',
      },
    })
    const { editor } = useUnboundOverridesStore()
    await editor.open('abc')
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      mxprio: 'The field MX Priority is required.',
      mx: 'The field MX Host is required.',
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { host: expect.objectContaining({ rr: 'MX', mx: '' }) },
      { module: 'unbound', controller: 'settings', path: 'hosts.host', uuid: 'abc' }
    )
  })
})

describe('aliases', () => {
  it('are listed under their override, with its host or domain where theirs is empty', async () => {
    search.mockResolvedValueOnce({
      rows: [
        override('A', {
          _children: [
            { uuid: 'a', enabled: '1', hostname: 'files', domain: '', description: 'Shares' },
            { uuid: 'b', enabled: '0', hostname: '', domain: 'other.example', description: '' },
          ],
        }),
      ],
    })
    const { list } = useUnboundOverridesStore()
    await list.load()
    expect(
      list.rows[0]!.aliases.map(({ id, host, enabled, name }) => [id, host, enabled, name])
    ).toEqual([
      ['a', 'id-A', true, 'files.lab.example'],
      ['b', 'id-A', false, 'nas.other.example'],
    ])
  })

  it('start on the override they are added to, and reload the overrides when saved', async () => {
    get.mockResolvedValueOnce({
      alias: {
        enabled: '1',
        host: { 'id-A': { value: 'nas.lab.example', selected: 1 } },
        hostname: '',
        domain: '',
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useUnboundAliasesStore()
    store.newFor = 'id-A'
    await store.editor.open()
    expect(get).toHaveBeenCalledWith('/unbound/settings/get_host_alias', undefined, {
      host: 'id-A',
    })
    // On its override, it can be saved as it opens.
    expect(store.editor.detail?.seeded).toBe(true)
    expect(await store.editor.save({ ...store.editor.detail!.form, hostname: 'files' })).toBe(true)
    expect(search).toHaveBeenCalledWith('/unbound/settings/search_host_override')
    expect(useUnboundServiceStore().apply.pending).toBe(true)
  })
})

describe('pending changes', () => {
  it('lists a removal with the saves, and notifies it', async () => {
    post.mockResolvedValueOnce({ result: 'deleted' })
    search.mockResolvedValueOnce({ rows: [] })
    const notify = vi.spyOn(bus, 'emit')
    const { removal } = useUnboundOverridesStore()
    expect(await removal.run('id-A', 'nas.lab.example')).toBe(true)
    const { apply } = useUnboundServiceStore()
    expect(apply.pending).toBe(true)
    const removed = {
      severity: 'success',
      message: rendersAs('Removed nas.lab.example and its aliases.'),
    }
    expect(apply.changes).toEqual([removed])
    expect(notify).toHaveBeenCalledWith('notify', removed)
  })

  it('lists a blocklist change under the blocklists, not the records', async () => {
    post.mockResolvedValueOnce({ result: 'deleted' })
    search.mockResolvedValueOnce({ rows: [] })
    await useUnboundBlocklistsStore().removal.run('b1', 'Ads')
    const service = useUnboundServiceStore()
    expect(service.blocklists.changes).toHaveLength(1)
    expect(service.apply.pending).toBe(false)
  })

  it('lists an import with what was imported, and a partial one without', async () => {
    const service = useUnboundServiceStore()
    const { importCsv } = useUnboundOverridesStore()
    search.mockResolvedValue({ rows: [] })
    post.mockResolvedValueOnce({ inserted: 1, updated: 0, validations: [] })
    const notify = vi.spyOn(bus, 'emit')
    await importCsv.run('csv')
    expect(service.apply.changes).toHaveLength(1)
    expect(notify).toHaveBeenCalledWith('notify', service.apply.changes[0])

    service.apply.settle()
    post.mockResolvedValueOnce({
      inserted: 1,
      updated: 0,
      validations: [{ sequence: '0', message: 'Bad' }],
    })
    expect(await importCsv.run('csv')).toBe(false)
    expect(service.apply.pending).toBe(true)
    expect(service.apply.changes).toEqual([])
  })
})

describe('settings', () => {
  it('marks a forwarding setting pending, to apply with the other changes', async () => {
    get.mockResolvedValueOnce({ unbound: { forwarding: { enabled: '0' } } })
    post.mockResolvedValueOnce({ result: 'saved' })
    const service = useUnboundServiceStore()
    const { forwarding } = useUnboundSettingsStore()
    await forwarding.load()
    forwarding.form!['forwarding.enabled'] = true
    expect(await forwarding.save()).toBe(true)
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/unbound/settings/set', {
      unbound: { forwarding: { enabled: '1' } },
    })
    expect(service.apply.pending).toBe(true)
  })

  it('applies all pending changes when the Settings tab saves', async () => {
    const option = (value: string) => ({ [value]: { value, selected: 1 } })
    get.mockResolvedValueOnce({
      unbound: {
        general: { enabled: '1', port: '53', local_zone_type: option('transparent') },
        advanced: {
          logverbosity: option('1'),
          valloglevel: option('0'),
          privateaddress: option('10.0.0.0/8'),
        },
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    get.mockResolvedValue({ status: 'running' })
    const service = useUnboundServiceStore()
    service.apply.mark()
    const { general } = useUnboundSettingsStore()
    await general.load()
    expect(await general.save()).toBe(true)
    expect(post.mock.calls[1]![0]).toBe('/unbound/service/reconfigure_general')
    expect(service.apply.pending).toBe(false)
  })
})

describe('statistics', () => {
  it('lists the total, then the threads in order', async () => {
    const thread = (queries: string) => ({ num: { queries }, requestlist: {}, recursion: {} })
    get.mockResolvedValueOnce({
      status: 'ok',
      data: {
        thread10: thread('3'),
        thread2: thread('2'),
        total: thread('5'),
        time: { now: '1797022692.5', up: '60', elapsed: '30' },
      },
    })
    const { stats } = useUnboundStatisticsStore()
    await stats.load()
    expect(stats.data!.columns.map((c) => [c.id, c.stats.num.queries])).toEqual([
      ['total', '5'],
      ['thread2', '2'],
      ['thread10', '3'],
    ])
    expect(stats.data!.now).toBe(1797022692500)
  })
})

describe('blocklist tester', () => {
  it('says when the firewall refuses to test', async () => {
    post.mockResolvedValueOnce({ status: 'error' })
    const { results } = useUnboundTesterStore()
    await results.load(['example.com'], '')
    expect(results.error).toBeNull()
    expect(results.data).toEqual({ refused: true })
    expect(post).toHaveBeenCalledWith('/unbound/diagnostics/test_blocklist', {
      domain: 'example.com',
      src: '',
    })
  })

  it('reads the one-domain answer of older firewalls, asking per domain', async () => {
    post
      .mockResolvedValueOnce({ status: 'OK', action: 'Pass' })
      .mockResolvedValueOnce({ status: 'OK', action: 'Pass' })
      .mockResolvedValueOnce({
        status: 'OK',
        action: 'Block',
        policy: { bl: 'EasyPrivacy', source_nets: ['10.0.0.0/8'] },
      })
    const { results } = useUnboundTesterStore()
    await results.load(['example.com', 'tracker.example'], '')
    expect(post).toHaveBeenCalledTimes(3)
    expect(results.data).toMatchObject({
      refused: false,
      rows: [
        { domain: 'example.com', action: 'Pass', blocklist: '' },
        {
          domain: 'tracker.example',
          action: 'Block',
          blocklist: 'EasyPrivacy',
          sourceNets: ['10.0.0.0/8'],
        },
      ],
    })
  })
})
