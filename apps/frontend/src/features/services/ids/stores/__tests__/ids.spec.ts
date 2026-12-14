import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { settingsHidden } from '../../fields'
import { firewallTime } from '../../time'
import { alertKey, useIdsAlertsStore } from '../alerts'
import { useIdsPoliciesStore } from '../policies'
import { references, useIdsRulesStore } from '../rules'
import { useIdsRulesetsStore } from '../rulesets'
import { useIdsServiceStore } from '../service'
import { useIdsUserRulesStore } from '../userRules'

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

const page = { page: 2, pageSize: 25, sort: null }

describe('service', () => {
  it('apply rule changes with reload_rules, whose "OK" is configd output', async () => {
    post.mockResolvedValueOnce({ status: 'OK\n\n' })
    get.mockResolvedValueOnce({ status: 'running' })
    const store = useIdsServiceStore()
    store.apply.mark()
    await store.apply.apply()
    expect(post).toHaveBeenCalledWith('/ids/service/reload_rules', {}, undefined, {
      timeout: 120_000,
    })
    expect(store.apply.pending).toBe(false)
    expect(store.apply.error).toBe(null)
  })

  it('stay pending when the rules fail to install, with the firewall reason', async () => {
    post.mockResolvedValueOnce({ status: 'template error' })
    const store = useIdsServiceStore()
    store.apply.mark()
    await store.apply.apply()
    expect(store.apply.pending).toBe(true)
    expect(store.apply.error?.[0]).toMatchObject({ params: { status: 'template error' } })
  })

  it('apply what was pending once the rules are downloaded', async () => {
    post.mockResolvedValueOnce({ status: 'OK\n' })
    const store = useIdsServiceStore()
    store.apply.mark()
    expect(await store.updateRules.run()).toBe(true)
    expect(store.apply.pending).toBe(false)
  })
})

describe('settings', () => {
  it('show the fields of the capture mode and the detect profile', () => {
    expect(settingsHidden({ 'general.mode': 'pcap', 'general.detect.Profile': '' })).toEqual([
      'general.divert_listeners',
      'general.detect.toclient_groups',
      'general.detect.toserver_groups',
    ])
    expect(
      settingsHidden({ 'general.mode': 'divert', 'general.detect.Profile': 'custom' })
    ).toEqual(['general.promisc', 'general.interfaces'])
  })
})

describe('rulesets', () => {
  it('read the download time, and turn on all that are off at once', async () => {
    post.mockResolvedValueOnce({
      rows: [
        {
          description: 'ET open/botcc',
          filename: 'botcc.rules',
          documentation_url: 'https://rules.emergingthreats.net/',
          modified_local: '2026/12/11 2:05',
          enabled: '1',
        },
        {
          description: 'abuse.ch/URLhaus',
          filename: 'urlhaus.rules',
          modified_local: null,
          enabled: '0',
        },
        {
          description: 'ET open/games',
          filename: 'games.rules',
          modified_local: null,
          enabled: '0',
        },
      ],
    })
    const store = useIdsRulesetsStore()
    await store.list.load()
    expect(store.list.rows[0]).toMatchObject({
      id: 'botcc.rules',
      enabled: true,
      updated: new Date(2026, 11, 11, 2, 5).getTime(),
    })
    expect(store.anyInstalled).toBe(true)

    post.mockResolvedValueOnce({ status: '1' }).mockResolvedValueOnce({ rows: [] })
    expect(await store.toggleAll.run(true)).toBe(true)
    expect(post).toHaveBeenNthCalledWith(
      2,
      '/ids/settings/toggle_ruleset/{filenames}/{enabled}',
      {},
      { filenames: 'urlhaus.rules,games.rules', enabled: '1' }
    )
    expect(useIdsServiceStore().apply.pending).toBe(true)
  })
})

describe('ruleset properties', () => {
  it('save them by the firewall names, and show its reasons when refused', async () => {
    post.mockResolvedValueOnce({ result: 'saved' })
    get.mockResolvedValueOnce({ properties: { 'abuse_ch.token': 'abc' } })
    const store = useIdsRulesetsStore()
    expect(await store.saveProperties.run({ 'abuse_ch.token': 'abc' })).toBe(true)
    expect(post).toHaveBeenCalledWith('/ids/settings/set_rulesetproperties', {
      properties: { 'abuse_ch.token': 'abc' },
    })
    expect(store.properties.data).toEqual({ 'abuse_ch.token': 'abc' })

    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'ids.fileTags.tag.x.value': 'Invalid characters.' },
    })
    get.mockResolvedValueOnce({ properties: { 'abuse_ch.token': 'abc' } })
    store.saveProperties.attach()
    expect(await store.saveProperties.run({ 'abuse_ch.token': 'a$b' })).toBe(false)
    expect(JSON.stringify(store.saveProperties.error)).toContain('Invalid characters.')
  })
})

describe('rules', () => {
  it('ask the firewall for a page, sorted and filtered', async () => {
    post.mockResolvedValueOnce({
      rows: [
        {
          sid: 2001219,
          msg: 'ET SCAN Potential SSH Scan',
          source: 'emerging-scan.rules',
          action: 'drop',
          enabled: true,
          classtype: 'attempted-recon',
        },
      ],
      total: 30,
    })
    const store = useIdsRulesStore()
    store.filters.search = 'ssh'
    store.filters.filters = { classtype: 'attempted-recon' }
    await store.list.load({ ...page, sort: { id: 'msg', desc: true } })
    expect(post).toHaveBeenCalledWith('/ids/settings/search_installed_rules', {
      current: 2,
      rowCount: 25,
      sort: { msg: 'desc' },
      searchPhrase: 'ssh',
      classtype: 'attempted-recon',
    })
    expect(store.list.total).toBe(30)
    expect(store.list.rows[0]).toMatchObject({ sid: '2001219', enabled: true, action: 'drop' })
  })

  it('read a rule, its metadata and links', async () => {
    get.mockResolvedValueOnce({
      sid: 2100498,
      rev: 7,
      msg: 'GPL ATTACK_RESPONSE id check returned root',
      enabled: '1',
      action: { alert: { value: 'Alert', selected: 1 }, drop: { value: 'Drop', selected: 0 } },
      classtype: 'bad-unknown',
      reference: 'url,doc.emergingthreats.net/2100498\ncve,2002-0001\nnessus,1234',
      reference_html: '<small>…</small>',
    })
    const store = useIdsRulesStore()
    await store.info.load('2100498')
    expect(store.info.data).toMatchObject({
      sid: '2100498',
      revision: '7',
      enabled: true,
      action: 'alert',
      metadata: [['classtype', 'bad-unknown']],
    })
    expect(store.info.data?.references).toHaveLength(2)
  })

  it('link url and cve references only', () => {
    expect(references('url,example.com/a\ncve,2024-1\nbugtraq,5')).toEqual([
      { label: 'example.com/a', url: 'https://example.com/a' },
      { label: '2024-1', url: 'https://cve.mitre.org/cgi-bin/cvename.cgi?name=2024-1' },
    ])
  })

  it('save a rule as an adjustment, which waits for an apply', async () => {
    post.mockResolvedValueOnce({ result: 'saved' })
    get.mockResolvedValueOnce([])
    const store = useIdsRulesStore()
    expect(await store.save.run('2001219', true, 'drop')).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/ids/settings/set_rule/{sid}',
      { action: 'drop', enabled: '1' },
      { sid: '2001219' }
    )
    expect(useIdsServiceStore().apply.pending).toBe(true)
  })
})

describe('alerts', () => {
  it('search the action as one more word, in the log chosen', async () => {
    post.mockResolvedValueOnce({
      rows: [
        {
          timestamp: '2026-12-11T09:14:02.123456+0100',
          filepos: 4096,
          fileid: '2',
          alert_sid: 2001219,
          alert_action: 'blocked',
          alert: 'ET SCAN Potential SSH Scan',
          in_iface: 'vtnet1^',
          src_ip: '198.51.100.7',
          src_port: 51234,
        },
      ],
      total: 51,
    })
    const store = useIdsAlertsStore()
    store.filters.search = 'scan'
    store.filters.action = 'blocked'
    store.filters.log = '2'
    await store.list.load(page)
    expect(post).toHaveBeenCalledWith('/ids/service/query_alerts', {
      current: 2,
      rowCount: 25,
      searchPhrase: 'scan blocked',
      fileid: '2',
    })
    expect(store.list.rows[0]).toMatchObject({
      id: '4096.2',
      time: Date.UTC(2026, 11, 11, 8, 14, 2, 123),
      device: 'vtnet1',
      sourcePort: '51234',
      sid: '2001219',
    })
    expect(alertKey('4096.2')).toEqual({ filepos: '4096', fileid: '2' })
  })

  it('know an alert that is gone from its log', async () => {
    get.mockResolvedValueOnce([])
    const store = useIdsAlertsStore()
    await store.detail.load('17')
    expect(get).toHaveBeenCalledWith('/ids/service/get_alert_info/{alertId}', { alertId: '17' })
    expect(store.detail.data).toBe(null)
  })
})

describe('policies', () => {
  it('list by priority, as they apply', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'b',
          enabled: '1',
          prio: '10',
          rulesets: '',
          action: 'alert',
          '%action': 'Alert',
          new_action: 'drop',
          '%new_action': 'Drop',
          description: 'Later',
        },
        {
          uuid: 'a',
          enabled: '0',
          prio: '2',
          rulesets: 'botcc.rules',
          action: '',
          new_action: 'alert',
          description: 'First',
        },
      ],
    })
    const store = useIdsPoliciesStore()
    await store.list.load()
    expect(store.list.rows.map((row) => row.description)).toEqual(['First', 'Later'])
    expect(store.list.rows[1]).toMatchObject({ action: 'Alert', newAction: 'Drop' })
  })
})

describe('user rules', () => {
  it('ask the firewall to check one, and show its messages by field', async () => {
    get.mockResolvedValueOnce({ rule: { enabled: '1', description: '', source: 'lan net' } })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: {
        'rule.source': 'Please specify a valid network segment or IP address.',
        'rule.description': 'A value is required.',
      },
    })
    const { editor } = useIdsUserRulesStore()
    await editor.open()
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      source: 'Please specify a valid network segment or IP address.',
      description: 'A value is required.',
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { rule: expect.objectContaining({ source: 'lan net' }) },
      { module: 'ids', controller: 'settings', path: 'userDefinedRules.rule' }
    )
  })
})

describe('time', () => {
  it('read upstream "Y/m/d G:i" as local time', () => {
    expect(firewallTime('2026/1/5 9:07')).toBe(new Date(2026, 0, 5, 9, 7).getTime())
    expect(firewallTime('not installed')).toBe(null)
  })
})
