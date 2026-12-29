import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)
const download = vi.hoisted(() => ({ saveText: vi.fn() }))
vi.mock('@/lib/download', async (actual) => ({
  ...(await actual<typeof import('@/lib/download')>()),
  ...download,
}))

import { useAliasesStore } from '../aliases'
import { useAliasUpdatesStore } from '../updates'
import { useGeoipStore } from '../geoip'

const uuid = '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b'

const row = (fields: Record<string, unknown>) => ({
  enabled: '1',
  description: '',
  content: '',
  expire: '',
  current_items: '',
  last_updated: '',
  categories_uuid: [],
  ...Object.fromEntries(
    [
      'eval_nomatch',
      'eval_match',
      'in_block_p',
      'in_block_b',
      'in_pass_p',
      'in_pass_b',
      'out_block_p',
      'out_block_b',
      'out_pass_p',
      'out_pass_b',
    ].map((key) => [key, ''])
  ),
  ...fields,
})

describe('aliases store', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({
      rows: [
        row({
          uuid,
          name: 'web',
          type: 'host',
          content: '10.0.0.1\n10.0.0.2',
          current_items: '2',
          eval_match: '7',
          categories_uuid: ['c1'],
        }),
        row({ uuid: 'bogons', name: 'bogons', type: 'external', current_items: '10' }),
      ],
    })
    api.getJson.mockResolvedValue({ rows: [] })
  })

  it('lists the aliases; the system ones are keyed by name', async () => {
    const { list } = useAliasesStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/alias/search_item')
    expect(list.rows).toMatchObject([
      {
        id: uuid,
        enabled: true,
        name: 'web',
        content: ['10.0.0.1', '10.0.0.2'],
        dynamic: false,
        loaded: 2,
        categories: ['c1'],
        system: false,
      },
      { id: 'bogons', dynamic: true, loaded: 10, system: true },
    ])
    expect(list.rows[0]!.counters).toMatchObject({ eval_match: 7, in_block_p: null })
  })

  it('checks an alias with its content one entry per line', async () => {
    api.getJson.mockResolvedValue({
      alias: {
        enabled: '1',
        name: 'web',
        type: { host: { value: 'Host(s)', selected: 1 }, port: { value: 'Port(s)', selected: 0 } },
        proto: { IPv4: { value: 'IPv4', selected: 0 }, IPv6: { value: 'IPv6', selected: 0 } },
        categories: [],
        updatefreq: '',
        content: {
          '10.0.0.1': { value: '10.0.0.1', selected: 1 },
          __lan_network: { value: '__lan_network', selected: 0, description: 'lan net' },
        },
        path_expression: '',
        authtype: { '': { value: 'None', selected: 1 } },
        username: '',
        password: '',
        interface: { '': { value: 'None', selected: 1 } },
        counters: '0',
        expire: '',
        description: '',
      },
    })
    const { editor } = useAliasesStore()
    await editor.open('a1')
    expect(editor.detail!.form).toMatchObject({ type: 'host', content: ['10.0.0.1'] })
    api.postJson.mockResolvedValueOnce({ result: 'ok' })
    await editor.verify!({ ...editor.detail!.form, content: ['10.0.0.1', '10.0.0.2'] })
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { alias: expect.objectContaining({ type: 'host', content: '10.0.0.1\n10.0.0.2' }) },
      { module: 'firewall', controller: 'alias', path: 'aliases.alias', uuid: 'a1' }
    )
  })

  it.each([
    ['host', '0.5'],
    ['urltable', '0.5'],
    ['urljson', '0.5'],
    ['network', ''],
    ['geoip', ''],
    ['url', ''],
  ])('checks and saves a refreshed alias made %s with the frequency "%s"', async (type, sent) => {
    api.getJson.mockResolvedValue({
      alias: {
        name: 'web',
        type: { host: { value: 'Host(s)', selected: 1 } },
        updatefreq: '0.5',
        content: {},
      },
    })
    const { editor } = useAliasesStore()
    const body = { alias: expect.objectContaining({ type, updatefreq: sent }) }

    await editor.open('a1')
    const form = { ...editor.detail!.form, type }
    api.postJson.mockResolvedValue({ result: 'ok' })
    await editor.verify!(form)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      body,
      expect.anything()
    )

    api.postJson.mockResolvedValue({ result: 'saved' })
    await editor.save(form)
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/alias/set_item/{uuid}', body, {
      uuid: 'a1',
    })

    await editor.open()
    await editor.save(form)
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/alias/add_item', body)
  })

  it.each([
    ['url', true],
    ['urltable', true],
    ['urljson', true],
    ['host', false],
    ['network', false],
  ])('checks and saves an alias with authorization made %s', async (type, kept) => {
    const auth = { authtype: 'Basic', username: 'user', password: 'secret' }
    api.getJson.mockResolvedValue({
      alias: {
        name: 'web',
        type: { urltable: { value: 'URL Table (IPs)', selected: 1 } },
        authtype: { Basic: { value: 'Basic', selected: 1 } },
        username: auth.username,
        password: auth.password,
        content: {},
      },
    })
    const { editor } = useAliasesStore()
    const sent = kept ? auth : { authtype: '', username: '', password: '' }
    const body = { alias: expect.objectContaining({ type, ...sent }) }

    await editor.open('a1')
    const form = { ...editor.detail!.form, type }
    api.postJson.mockResolvedValue({ result: 'ok' })
    await editor.verify!(form)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      body,
      expect.anything()
    )

    api.postJson.mockResolvedValue({ result: 'saved' })
    await editor.save(form)
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/alias/set_item/{uuid}', body, {
      uuid: 'a1',
    })
  })

  it('turns several aliases on, one request each, and leaves it to apply', async () => {
    const { apply, toggle } = useAliasesStore()
    api.postJson.mockResolvedValue({ result: 'Enabled', changed: true })
    expect(await toggle.run(['a1', 'a2'], true)).toBe(true)
    expect(api.postJson.mock.calls).toEqual([
      ['/firewall/alias/toggle_item/{uuid}/{enabled}', {}, { uuid: 'a1', enabled: '1' }],
      ['/firewall/alias/toggle_item/{uuid}/{enabled}', {}, { uuid: 'a2', enabled: '1' }],
    ])
    expect(apply.pending).toBe(true)

    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/alias/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
  })

  it('leaves the aliases toggled to apply when a later one fails', async () => {
    const { apply, toggle } = useAliasesStore()
    api.postJson
      .mockResolvedValueOnce({ result: 'Enabled', changed: true })
      .mockRejectedValueOnce(new Error('down'))
    expect(await toggle.run(['a1', 'a2', 'a3'], true)).toBe(false)
    expect(api.postJson).toHaveBeenCalledTimes(2)
    expect(apply.pending).toBe(true)
  })

  it.each([
    [true, 'Could not enable the alias.'],
    [false, 'Could not disable the alias.'],
  ])('says when the firewall refuses to set an alias to %s', async (enabled, error) => {
    const { apply, list, toggle } = useAliasesStore()
    api.postJson.mockResolvedValueOnce({ result: 'failed' })
    expect(await toggle.run([uuid], enabled)).toBe(false)
    expect(toggle.error!.map(rendered)).toEqual([error])
    expect(apply.pending).toBe(false)
    // Listed again: the firewall refuses an alias that is gone.
    expect(api.postSearch).toHaveBeenCalledTimes(1)
    expect(list.rows).toHaveLength(2)
  })

  it('stops at a refused alias, and leaves those that changed before it to apply', async () => {
    const { apply, toggle } = useAliasesStore()
    api.postJson
      .mockResolvedValueOnce({ result: 'Enabled', changed: true })
      .mockResolvedValueOnce({ result: 'failed' })
    expect(await toggle.run(['a1', 'a2', 'a3'], true)).toBe(false)
    expect(api.postJson).toHaveBeenCalledTimes(2)
    expect(toggle.error!.map(rendered)).toEqual(['Could not enable the aliases.'])
    expect(apply.pending).toBe(true)
  })

  it('leaves nothing to apply when the aliases before a refused one were on already', async () => {
    const { apply, toggle } = useAliasesStore()
    api.postJson
      .mockResolvedValueOnce({ result: 'Enabled', changed: false })
      .mockResolvedValueOnce({ result: 'failed' })
    expect(await toggle.run(['a1', 'a2'], true)).toBe(false)
    expect(apply.pending).toBe(false)
  })

  it.each([
    ['nothing when no alias changed', { result: 'Enabled', changed: false }, false],
    ['an alias of which the answer does not say', { result: 'Enabled' }, true],
  ])('leaves to apply: %s', async (_, answer, pending) => {
    const { apply, toggle } = useAliasesStore()
    api.postJson.mockResolvedValueOnce(answer)
    expect(await toggle.run(['a1'], true)).toBe(true)
    expect(apply.pending).toBe(pending)
  })

  it('removes several aliases in one request', async () => {
    const { apply, removeMany } = useAliasesStore()
    api.postJson.mockResolvedValueOnce({ result: 'deleted' })
    expect(await removeMany.run(['a1', 'a2'])).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias/del_item/{uuids}',
      {},
      { uuids: 'a1,a2' }
    )
    expect(apply.pending).toBe(true)
  })

  it('exports the chosen aliases as JSON', async () => {
    const { exportSome } = useAliasesStore()
    api.postJson.mockResolvedValueOnce({ aliases: { alias: { a1: { name: 'web' } } } })
    await exportSome.run(['a1'])
    expect(api.postJson).toHaveBeenCalledWith('/firewall/alias/export', { ids: ['a1'] })
    expect(download.saveText).toHaveBeenCalledWith(
      JSON.stringify({ aliases: { alias: { a1: { name: 'web' } } } }, null, 2),
      'aliases.json'
    )
  })

  it('imports nothing when one alias is not valid, and names it', async () => {
    const { apply, importer } = useAliasesStore()
    api.postJson.mockResolvedValueOnce({
      status: 'failed',
      new: 1,
      existing: 0,
      validations: { 'x1.name': 'An alias with this name already exists.' },
    })
    expect(await importer.run('{"aliases":{"alias":{"x1":{"name":"web"}}}}')).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/alias/import', {
      data: { aliases: { alias: { x1: { name: 'web' } } } },
    })
    expect(apply.pending).toBe(false)
  })

  it('imports a valid file and leaves it to apply; refuses what is not JSON', async () => {
    const { apply, importer } = useAliasesStore()
    expect(await importer.run('name;type')).toBe(false)
    expect(api.postJson).not.toHaveBeenCalled()

    api.postJson.mockResolvedValueOnce({ status: 'ok', new: 1, existing: 0 })
    expect(await importer.run('{"aliases":{"alias":{"x1":{"name":"web"}}}}')).toBe(true)
    expect(apply.pending).toBe(true)
    expect(apply.changes.map((change) => rendered(change.message))).toEqual([
      'Imported the aliases.',
    ])
  })
})

describe('GeoIP settings store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  const geoip = (fields: Record<string, unknown>) => ({
    alias: { geoip: { url: '', usages: 0, address_count: 0, timestamp: null, ...fields } },
  })

  it('says when GeoIP aliases have no source', async () => {
    api.getJson.mockResolvedValueOnce(geoip({ usages: 2 }))
    const store = useGeoipStore()
    await store.form.load()
    expect(store.unsourced).toBe(true)

    api.getJson.mockResolvedValueOnce(geoip({ usages: 2, address_count: 5000 }))
    await store.form.load()
    expect(store.unsourced).toBe(false)
  })

  it("saves the source, which waits for the aliases' apply", async () => {
    api.getJson.mockResolvedValueOnce(geoip({}))
    const store = useGeoipStore()
    await store.form.load()
    store.form.form!.url = 'https://example.com/geoip.zip'
    api.postJson.mockResolvedValueOnce({ result: 'saved' })
    expect(await store.form.save()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/alias/set_geo_ip', {
      alias: { geoip: { url: 'https://example.com/geoip.zip' } },
    })
    expect(useAliasesStore().apply.pending).toBe(true)
  })
})

describe('alias updates store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('fails when the firewall says the update failed', async () => {
    const { bogons } = useAliasUpdatesStore()
    api.postJson.mockResolvedValueOnce({ status: 'failed', message: 'Error updating action' })
    expect(await bogons.run()).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith(
      '/firewall/alias/update/{action}',
      {},
      { action: 'bogons' }
    )
    api.postJson.mockResolvedValueOnce({ status: 'ok', message: 'Update completed' })
    expect(await bogons.run()).toBe(true)
  })
})
