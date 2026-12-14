import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { settingsHidden } from '../../fields'
import { monitStatus } from '../../statusDot'
import { useMonitAlertsStore } from '../alerts'
import { useMonitServicesStore } from '../services'
import { useMonitSettingsStore } from '../settings'
import { collectedTimes, parseReport, useMonitStatusStore } from '../status'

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

/** Monit's text report as the firewall wraps it, a colour as a span. */
const report = `<div class="alert"><pre>Monit 5.34.3 uptime: 1h 2m

System 'fw01.lab'
  status                       <span class="text-success">OK</span>
  monitoring status            Monitored
  load average                 [0.31] [0.28] [0.25]
  memory usage                 812.4 MB [20.3%]
  data collected               Sat, 13 Dec 2026 09:14:02

Process 'unbound'
  status                       Does not exist
  monitoring status            Monitored
  data collected               Sat, 13 Dec 2026 09:14:02
</pre></div>`

describe('status', () => {
  it('read a block per service from Monit’s report, its values verbatim', () => {
    const [system, process] = parseReport(report)
    expect(system).toMatchObject({
      name: 'fw01.lab',
      type: 'System',
      status: 'OK',
      monitoring: 'Monitored',
      details: [
        { label: 'load average', value: '[0.31] [0.28] [0.25]' },
        { label: 'memory usage', value: '812.4 MB [20.3%]' },
      ],
    })
    expect(monitStatus(system!).severity).toBe('success')
    expect(monitStatus(process!)).toMatchObject({
      severity: 'danger',
      label: { text: 'Does not exist' },
    })
  })

  it('take the times from the XML report, which gives them in epoch seconds', () => {
    const one = {
      result: 'ok',
      status: { service: { name: 'RootFs', collected_sec: '1797119874' } },
    }
    expect(collectedTimes(one)).toEqual(new Map([['RootFs', 1797119874000]]))
    expect(collectedTimes({ result: 'failed', status: 'Failed to connect' })).toEqual(new Map())
  })

  it('say Monit does not run when the firewall cannot reach it', async () => {
    get.mockResolvedValue({ result: 'failed', status: 'Failed to connect' })
    const store = useMonitStatusStore()
    await store.report.load()
    expect(get).toHaveBeenCalledWith('/monit/status/get/{format}', { format: 'text' })
    expect(store.report.data).toEqual({ running: false, services: [] })
    expect(store.report.error).toBe(null)
  })
})

describe('settings', () => {
  it('read the general node and write it back under it', async () => {
    get.mockResolvedValueOnce({
      monit: {
        enabled: '1',
        interval: '120',
        mailserver: { '127.0.0.1': { value: '127.0.0.1', selected: 1 } },
        password: 'secret',
        ssl: '0',
        sslversion: { auto: { value: 'AUTO', selected: 1 } },
        httpdAllow: { '': { value: '', selected: 1 } },
      },
      result: 'ok',
    })
    const store = useMonitSettingsStore()
    await store.form.load()
    expect(store.enabled).toBe(true)
    expect(store.form.saved).toMatchObject({
      'general.mailserver': ['127.0.0.1'],
      'general.password': 'secret',
      'general.sslversion': 'auto',
      'general.httpdAllow': [],
    })
    expect(settingsHidden(store.form.saved!)).toEqual(['general.sslversion', 'general.sslverify'])
  })
})

describe('services', () => {
  it('list them with their type and tests by name', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'a',
          enabled: '1',
          name: '$HOST',
          type: 'system',
          '%type': 'System',
          tests: 'x,y',
          '%tests': 'MemoryUsage, CPUUsage',
          description: '',
        },
      ],
    })
    const store = useMonitServicesStore()
    await store.list.load()
    expect(store.list.rows).toEqual([
      {
        id: 'a',
        enabled: true,
        name: '$HOST',
        type: 'System',
        tests: ['MemoryUsage', 'CPUUsage'],
        description: '',
      },
    ])
  })

  it('turn one off from the list, and wait for an apply', async () => {
    post.mockResolvedValueOnce({ result: 'Disabled', changed: true })
    search.mockResolvedValueOnce({ rows: [] })
    const store = useMonitServicesStore()
    expect(await store.toggle.run('a', false, '$HOST')).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/monit/settings/toggle_service/{uuid}/{enabled}',
      {},
      { uuid: 'a', enabled: '0' }
    )
  })

  it('ask the firewall to check one, which names the fields its type needs', async () => {
    get.mockResolvedValueOnce({
      service: { name: 'web', type: { process: { value: 'Process', selected: 1 } } },
    })
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: {
        'service.pidfile': 'Please set at least one of Pidfile or Match.',
        'service.match': 'Please set at least one of Pidfile or Match.',
      },
    })
    const { editor } = useMonitServicesStore()
    await editor.open('abc')
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      pidfile: 'Please set at least one of Pidfile or Match.',
      match: 'Please set at least one of Pidfile or Match.',
    })
    expect(post).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { service: expect.objectContaining({ name: 'web', type: 'process' }) },
      { module: 'monit', controller: 'settings', path: 'service', uuid: 'abc' }
    )
  })
})

describe('tests and alerts', () => {
  it('list alerts with their events by name, every event when none', async () => {
    search.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'a',
          enabled: '0',
          recipient: 'root@localhost.local',
          noton: '1',
          events: 'connection,exec',
          '%events': 'Connection failed, Execution failed',
          description: '',
        },
      ],
    })
    const store = useMonitAlertsStore()
    await store.list.load()
    expect(store.list.rows[0]).toMatchObject({
      enabled: false,
      noton: true,
      events: ['Connection failed', 'Execution failed'],
    })
  })
})
