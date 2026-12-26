import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { useDnsmasqHostsStore } from '../hosts'
import { useDnsmasqLeasesStore } from '../leases'
import { useDnsmasqOptionsStore } from '../options'
import { useDnsmasqRangesStore } from '../ranges'
import { useDnsmasqServiceStore } from '../service'
import { useDnsmasqSettingsStore } from '../settings'
import { useDnsmasqTagListStore } from '../tagList'
import { useDnsmasqTagsStore } from '../tags'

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
  expire: 1_800_000_000,
  hwaddr: 'bc:24:11:00:00:10',
  iaid: '',
  address: '192.168.1.108',
  hostname: 'nas',
  client_id: '01:bc:24:11:00:00:10',
  if: 'vtnet1',
  if_descr: 'LAN',
  if_name: 'lan',
  mac_info: '',
  is_reserved: [],
  lease_type: 'dynamic',
  ...extra,
})

describe('leases', () => {
  it('read when they run out and how a host entry finds them', async () => {
    search.mockResolvedValueOnce({
      rows: [
        lease(),
        lease({
          address: '2001:db8::1a4',
          hostname: '*',
          iaid: 7340033,
          expire: 0,
          is_reserved: ['hwaddr'],
        }),
      ],
    })
    const store = useDnsmasqLeasesStore()
    await store.list.load()
    expect(store.isLoaded).toBe(true)
    expect(store.list.rows[0]).toMatchObject({
      id: '192.168.1.108',
      hostname: 'nas',
      expires: 1_800_000_000_000,
      reserved: false,
      reservedBy: null,
    })
    expect(store.list.rows[1]).toMatchObject({
      hostname: '',
      iaid: '7340033',
      expires: 0,
      reserved: true,
      reservedBy: 'hwaddr',
    })
  })
})

describe('hosts', () => {
  it('list their addresses one by one, under their FQDN', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'host-1',
          host: 'nas',
          domain: 'lab.example',
          ip: '10.0.0.21,2001:db8::21',
          hwaddr: 'bc:24:11:00:00:21',
          client_id: '',
          set_tag: 'tag-1',
          '%set_tag': 'pxe',
          descr: 'Storage',
        },
      ],
    })
    const { list } = useDnsmasqHostsStore()
    await list.load()
    expect(list.rows[0]).toMatchObject({
      fqdn: 'nas.lab.example',
      ips: ['10.0.0.21', '2001:db8::21'],
      macs: ['bc:24:11:00:00:21'],
      tag: 'pxe',
      filterKeys: ['tag-1'],
    })
  })

  it('start a new one with what a lease gives, and mark a save pending', async () => {
    get.mockResolvedValueOnce({
      host: {
        host: '',
        domain: '',
        local: '0',
        ip: { '': { value: '', selected: 1 } },
        hwaddr: { '': { value: '', selected: 1 } },
        client_id: '',
        set_tag: { '': { value: 'None', selected: 1 } },
        descr: '',
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useDnsmasqHostsStore()
    store.prefill = { host: 'nas', ip: ['10.0.0.21'], hwaddr: ['bc:24:11:00:00:21'] }
    await store.editor.open()
    const form = store.editor.detail!.form
    expect(form).toMatchObject({ host: 'nas', ip: ['10.0.0.21'], hwaddr: ['bc:24:11:00:00:21'] })
    // With its context's values, it can be saved as it opens.
    expect(store.editor.detail?.seeded).toBe(true)
    expect(await store.editor.save(form)).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/dnsmasq/settings/add_host',
      expect.objectContaining({
        host: expect.objectContaining({ ip: '10.0.0.21', hwaddr: 'bc:24:11:00:00:21' }),
      })
    )
    expect(useDnsmasqServiceStore().apply.pending).toBe(true)
  })
})

describe('options', () => {
  it('name their option, and the tag a match option sets', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'option-1',
          type: 'match',
          option: '',
          option6: '16',
          '%option6': 'vendor-class [16]',
          interface: '',
          tag: '',
          set_tag: 'tag-1',
          '%set_tag': 'voip',
          value: 'Yealink',
          description: 'VoIP phones',
        },
      ],
    })
    const { list } = useDnsmasqOptionsStore()
    await list.load()
    expect(list.rows[0]).toMatchObject({
      type: 'match',
      option: 'vendor-class [16]',
      interface: '',
      tags: ['voip'],
      filterKeys: ['tag-1'],
    })
  })
})

describe('ranges', () => {
  it('are filtered by their interface and the tag they set', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'range-1',
          interface: 'lan',
          '%interface': 'LAN',
          set_tag: '',
          start_addr: '::1000',
          end_addr: '::2000',
          description: '',
        },
      ],
    })
    const { list } = useDnsmasqRangesStore()
    await list.load()
    expect(list.rows[0]).toMatchObject({ interface: 'LAN', tag: '', filterKeys: ['lan'] })
  })
})

describe('tags', () => {
  it('reload what the filters offer after a removal', async () => {
    post.mockResolvedValueOnce({ result: 'deleted' })
    search.mockResolvedValueOnce({ rows: [] })
    get.mockResolvedValueOnce({
      tags: { items: [] },
      interfaces: {
        items: [
          { value: 'lan', label: 'LAN' },
          { value: 'lo0', label: 'Loopback' },
        ],
      },
    })
    const store = useDnsmasqTagsStore()
    expect(await store.removal.run('tag-1', 'pxe')).toBe(true)
    expect(post).toHaveBeenCalledWith('/dnsmasq/settings/del_tag/{uuid}', {}, { uuid: 'tag-1' })
    expect(useDnsmasqTagListStore().interfaces).toEqual([{ value: 'lan', label: 'LAN' }])
  })

  it('stay when a record still uses them', async () => {
    post.mockResolvedValueOnce({ result: 'failed' })
    const store = useDnsmasqTagsStore()
    expect(await store.removal.run('tag-1', 'pxe')).toBe(false)
    expect(search).not.toHaveBeenCalled()
  })
})

describe('options', () => {
  it('ask the firewall to check one, which names the cross-field rules of a match', async () => {
    get.mockResolvedValueOnce({
      option: {
        type: { set: { value: 'Set', selected: 0 }, match: { value: 'Match', selected: 1 } },
      },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: {
        'option.option': "Either 'Option' or 'Option6' is required.",
        'option.set_tag': "When type is 'Match', a tag must be set.",
      },
    })
    const { editor } = useDnsmasqOptionsStore()
    await editor.open()
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      option: "Either 'Option' or 'Option6' is required.",
      set_tag: "When type is 'Match', a tag must be set.",
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { option: expect.objectContaining({ type: 'match' }) },
      { module: 'dnsmasq', controller: 'settings', path: 'dhcp_options' }
    )
  })
})

describe('settings', () => {
  it('tell whether Dnsmasq is on, and apply once saved', async () => {
    get.mockResolvedValueOnce({
      dnsmasq: {
        enable: '0',
        interface: { lan: { value: 'LAN', selected: 1 } },
        add_mac: { '': { value: 'None', selected: 1 } },
        dhcp: { fqdn: '1', no_interface: {} },
      },
    })
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    get.mockResolvedValue({ status: 'running' })
    const service = useDnsmasqServiceStore()
    service.apply.mark()
    const store = useDnsmasqSettingsStore()
    expect(store.enabled).toBe(null)
    await store.form.load()
    expect(store.enabled).toBe(false)
    expect(store.form.form?.interface).toEqual(['lan'])
    expect(await store.form.save()).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/dnsmasq/settings/set',
      expect.objectContaining({ dnsmasq: expect.objectContaining({ interface: 'lan' }) })
    )
    expect(post).toHaveBeenLastCalledWith('/dnsmasq/service/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(service.apply.pending).toBe(false)
  })

  it('tell which interfaces Dnsmasq serves DHCP on', async () => {
    const store = useDnsmasqSettingsStore()
    expect(store.servesDhcp('wan')).toBe(true)
    get.mockResolvedValueOnce({
      dnsmasq: {
        interface: { lan: { value: 'LAN', selected: 1 }, opt1: { value: 'IoT', selected: 1 } },
        dhcp: { no_interface: { opt1: { value: 'IoT', selected: 1 } } },
      },
    })
    await store.form.load()
    expect(store.servesDhcp('lan')).toBe(true)
    expect(store.servesDhcp('wan')).toBe(false)
    expect(store.servesDhcp('opt1')).toBe(false)
  })
})

describe('record slices', () => {
  it('pass the firewall check through to the editor', async () => {
    const useStore = defineStore('test/dnsmasq/records', () =>
      recordSlices({
        apply: () => useDnsmasqServiceStore().apply,
        list: { loadFailed: msg('services.dnsmasq.hosts.errors.load'), fetch: async () => [] },
        editor: {
          fields: [{ key: 'host', kind: 'text' }],
          node: 'host',
          get: () => getJson('/dnsmasq/settings/get_host'),
          set: (_, body) => postJson('/dnsmasq/settings/add_host', body),
          verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'hosts' }),
          errors: {
            load: msg('services.dnsmasq.hosts.errors.load_one'),
            save: msg('services.dnsmasq.hosts.errors.save'),
            rejected: msg('services.dnsmasq.hosts.errors.rejected'),
          },
          notify: {
            created: 'services.dnsmasq.hosts.notify.created',
            saved: 'services.dnsmasq.hosts.notify.saved',
          },
          describe: (form) => String(form.host),
        },
        remove: (uuid) => postJson('/dnsmasq/settings/del_host/{uuid}', {}, { uuid }),
        removeFailed: (name) => msg('services.dnsmasq.hosts.errors.remove', { name }),
        removed: (name) => msg('services.dnsmasq.hosts.notify.removed', { name }),
      })
    )
    get.mockResolvedValueOnce({ host: { host: '' } })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'host.host': 'A value is required.' },
    })
    const store = useStore()
    await store.editor.open()
    expect(await store.editor.verify!({ host: '' })).toEqual({ host: 'A value is required.' })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { host: { host: '' } },
      { module: 'dnsmasq', controller: 'settings', path: 'hosts' }
    )
  })
})
