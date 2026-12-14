import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered } from '@/tests/messages'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { useToolsStore } from '../toolsStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** A form as the tools hold it: model fields by path. */
const form = (values: Record<string, string | boolean>) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [`settings.${key}`, value]))

const trace = form({
  hostname: 'example.org',
  ipproto: 'inet',
  protocol: 'udp',
  source_address: '',
})
const pingValues = {
  hostname: 'example.org',
  fam: 'ip',
  source_address: '',
  packetsize: '',
  disable_frag: true,
  interval: '',
  description: '',
}
const ping = form(pingValues)

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

function forbidden() {
  return new AxiosError('x', '403', undefined, undefined, {
    status: 403,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })
}

describe('trace route', () => {
  it('keeps the output as the firewall reports it', async () => {
    const hop = { ttl: '3', AS: 'AS0', host: '<b>x</b>', address: '192.0.2.1', probes: '1 ms' }
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      response: { rows: [hop], notice: 'note' },
    })
    const store = useToolsStore()
    await store.trace.run(trace)
    expect(store.trace.result).toEqual({ hops: [hop], notice: 'note', error: '' })
  })

  it('maps validations to fields', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'traceroute.settings.hostname': 'Provide a valid hostname or address.' },
    })
    const store = useToolsStore()
    await store.trace.run(trace)
    expect(store.trace.validations).toEqual({
      'settings.hostname': 'Provide a valid hostname or address.',
    })
    expect(store.trace.result).toBeNull()
  })
})

describe('ping', () => {
  it('creates a job, starts it and reloads the jobs', async () => {
    vi.mocked(postJson).mockImplementation(async (path) =>
      path === '/diagnostics/ping/set' ? { result: 'ok', uuid: 'j1' } : { status: 'ok' }
    )
    vi.mocked(getJson).mockResolvedValue({
      rows: [{ id: 'j1', status: 'running', hostname: 'example.org', send: 2, loss: null }],
    })
    const store = useToolsStore()
    await store.ping.start(ping)
    expect(postJson).toHaveBeenCalledWith('/diagnostics/ping/set', {
      ping: { settings: { ...pingValues, disable_frag: '1' } },
    })
    expect(postJson).toHaveBeenCalledWith('/diagnostics/ping/start/{jobid}', {}, { jobid: 'j1' })
    expect(store.ping.jobs.rows[0]).toMatchObject({ running: true, sent: '2', loss: '' })
  })

  it('keeps an error between polls until a reply arrives', async () => {
    const row = { id: 'j1', status: 'running', hostname: 'x', send: 3, received: 0 }
    vi.mocked(getJson)
      .mockResolvedValueOnce({ rows: [{ ...row, last_error: 'sendto: Host is down' }] })
      .mockResolvedValueOnce({ rows: [{ ...row, send: 5, last_error: null }] })
      .mockResolvedValueOnce({ rows: [{ ...row, send: 6, received: 1, last_error: null }] })
    const store = useToolsStore()
    await store.ping.jobs.load()
    await store.ping.jobs.load()
    expect(store.ping.jobs.rows[0]?.lastError).toBe('sendto: Host is down')
    await store.ping.jobs.load()
    expect(store.ping.jobs.rows[0]?.lastError).toBe('')
  })
})

describe('ping actions and errors', () => {
  const jobsReply = { rows: [{ id: 'j1', status: 'running', hostname: 'x' }] }

  it('reports a failed action and still reloads the jobs', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed', status_msg: 'No such job' })
    vi.mocked(getJson).mockResolvedValue(jobsReply)
    const store = useToolsStore()
    await store.ping.stopJob('j1')
    expect(rendered(store.ping.error)).toBe('No such job')
    expect(store.ping.jobs.error).toBeNull()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/ping/search_jobs')
    expect(store.ping.busyIds).toEqual([])
  })

  it('reports a rejected request', async () => {
    vi.mocked(postJson).mockRejectedValue(forbidden())
    vi.mocked(getJson).mockResolvedValue(jobsReply)
    const store = useToolsStore()
    await store.ping.removeJob('j1')
    expect(rendered(store.ping.error)).toMatch(/lacks the privilege/)
  })

  it('ignores a second action on a busy job', async () => {
    let finish: (value: unknown) => void = () => {}
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    vi.mocked(getJson).mockResolvedValue(jobsReply)
    const store = useToolsStore()
    const first = store.ping.stopJob('j1')
    expect(store.ping.busyIds).toEqual(['j1'])
    await store.ping.removeJob('j1')
    expect(postJson).toHaveBeenCalledTimes(1)
    finish({ status: 'ok' })
    await first
    expect(store.ping.busyIds).toEqual([])
  })

  it('keeps load, action and jobs errors apart', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const store = useToolsStore()
    await store.ping.open()
    await store.ping.stopJob('j1')
    expect(rendered(store.ping.loadError)).toMatch(/ping form/)
    expect(rendered(store.ping.error)).toMatch(/did not stop/)
    expect(rendered(store.ping.jobs.error)).toMatch(/ping jobs/)
  })

  it('maps validations when the job is rejected', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ping.settings.hostname': 'Required.' },
    })
    const store = useToolsStore()
    await store.ping.start(ping)
    expect(store.ping.validations).toEqual({ 'settings.hostname': 'Required.' })
    expect(store.ping.error).toBeNull()
  })
})

describe('open()', () => {
  it('reports a failure for both tools', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    const store = useToolsStore()
    await store.ping.open()
    await store.trace.open()
    expect(rendered(store.ping.loadError)).toMatch(/ping form/)
    expect(rendered(store.trace.loadError)).toMatch(/trace route form/)
    expect(store.ping.defaults).toBeNull()
  })

  it('lets only the newest call write', async () => {
    const settings = (hostname: string) => ({
      traceroute: {
        settings: {
          hostname,
          ipproto: { inet: { value: 'IPv4', selected: 1 } },
          protocol: { udp: { value: 'UDP', selected: 1 } },
          source_address: '',
        },
      },
    })
    let first: (value: unknown) => void = () => {}
    vi.mocked(getJson)
      .mockReturnValueOnce(new Promise((resolve) => (first = resolve)))
      .mockResolvedValueOnce(settings('new'))
    const store = useToolsStore()
    const slow = store.trace.open()
    await store.trace.open()
    first(settings('old'))
    await slow
    expect(store.trace.defaults?.['settings.hostname']).toBe('new')
  })
})

describe('trace lastForm', () => {
  it('is stored with the result and dropped when a new run starts', async () => {
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'ok', response: { rows: [] } })
    const store = useToolsStore()
    await store.trace.run(trace)
    expect(store.trace.lastForm).toEqual(trace)
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'failed' })
    await store.trace.run({ ...trace, 'settings.hostname': 'other' })
    expect(store.trace.lastForm).toBeNull()
    expect(store.trace.result).toBeNull()
    expect(rendered(store.trace.error)).toBe('The firewall did not run the trace.')
  })
})

describe('port probe', () => {
  const probeValues = {
    hostname: 'example.org',
    port: '443',
    ipproto: 'inet',
    source_address: '',
    source_port: '',
    showtext: true,
  }
  const probe = form(probeValues)

  it('reads the defaults with the flag as a boolean', async () => {
    vi.mocked(getJson).mockResolvedValue({
      portprobe: {
        settings: {
          hostname: '',
          port: '',
          ipproto: { inet: { value: 'IPv4', selected: 1 }, inet6: { value: 'IPv6', selected: 0 } },
          source_address: '',
          source_port: '',
          showtext: '0',
        },
      },
    })
    const store = useToolsStore()
    await store.probe.open()
    expect(store.probe.defaults).toEqual(
      form({ ...probeValues, hostname: '', port: '', showtext: false })
    )
    expect(store.probe.options['settings.ipproto']).toEqual([
      { value: 'inet', label: 'IPv4' },
      { value: 'inet6', label: 'IPv6' },
    ])
  })

  it('sends the flag as 0/1 and keeps the response', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      response: { message: 'Connection succeeded!', payload: 'SSH-2.0' },
    })
    const store = useToolsStore()
    await store.probe.run(probe)
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/portprobe/set',
      { portprobe: { settings: { ...probeValues, showtext: '1' } } },
      undefined,
      { timeout: 60_000 }
    )
    expect(store.probe.result).toEqual({ message: 'Connection succeeded!', payload: 'SSH-2.0' })
    expect(store.probe.lastForm).toEqual(probe)
  })

  it('maps validations and reports an empty response', async () => {
    vi.mocked(postJson).mockResolvedValueOnce({
      result: 'failed',
      validations: { 'portprobe.settings.port': 'Please specify a valid port number (1-65535).' },
    })
    const store = useToolsStore()
    await store.probe.run(probe)
    expect(store.probe.validations).toEqual({
      'settings.port': 'Please specify a valid port number (1-65535).',
    })

    vi.mocked(postJson).mockResolvedValueOnce({ result: 'ok', response: { payload: '' } })
    await store.probe.run(probe)
    expect(rendered(store.probe.error)).toBe('The firewall returned no probe output.')
  })
})

describe('DNS lookup', () => {
  const lookupValues = { hostname: 'example.org', server: '' }
  const lookup = form(lookupValues)

  it('starts from a public server when the firewall has none', async () => {
    vi.mocked(getJson).mockResolvedValue({ dns: { settings: { hostname: '', server: '' } } })
    const store = useToolsStore()
    await store.dns.open()
    expect(store.dns.defaults).toEqual(form({ hostname: '', server: '1.1.1.1' }))
  })

  it('splits the records into their fields, by type', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      response: {
        A: {
          answers: ['example.org.\t92\tIN\tA\t192.0.2.1'],
          query_time: '17 msec',
          server: '10.0.0.53',
        },
        TXT: {
          answers: ['example.org.\t3600\tIN\tTXT\t"v=spf1\t-all"', 'odd line'],
          query_time: null,
          server: null,
        },
      },
    })
    const store = useToolsStore()
    await store.dns.run(lookup)
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/dns_diagnostics/set',
      { dns: { settings: lookupValues } },
      undefined,
      { timeout: 60_000 }
    )
    expect(store.dns.result).toEqual({
      error: '',
      records: [
        {
          type: 'A',
          name: 'example.org.',
          ttl: '92',
          data: '192.0.2.1',
          server: '10.0.0.53',
          queryTime: '17 msec',
        },
        {
          type: 'TXT',
          name: 'example.org.',
          ttl: '3600',
          data: '"v=spf1\t-all"',
          server: '',
          queryTime: '',
        },
        { type: 'TXT', name: '', ttl: '', data: 'odd line', server: '', queryTime: '' },
      ],
    })
  })

  it('keeps no records and the failure as results', async () => {
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'ok', response: {} })
    const store = useToolsStore()
    await store.dns.run(lookup)
    expect(store.dns.result).toEqual({ records: [], error: '' })

    vi.mocked(postJson).mockResolvedValueOnce({
      result: 'ok',
      response: { error_message: 'Error: could not resolve' },
    })
    await store.dns.run(lookup)
    expect(store.dns.result).toEqual({ records: [], error: 'Error: could not resolve' })
  })

  it('maps validations to fields', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'dns.settings.server': 'Provide a valid server address.' },
    })
    const store = useToolsStore()
    await store.dns.run(lookup)
    expect(store.dns.validations).toEqual({ 'settings.server': 'Provide a valid server address.' })
    expect(store.dns.error).toBeNull()
  })
})
