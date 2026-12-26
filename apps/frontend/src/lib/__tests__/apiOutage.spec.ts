import axios, {
  AxiosError,
  CanceledError,
  type CreateAxiosDefaults,
  type InternalAxiosRequestConfig,
} from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleOutages } from '../apiOutage'
import { bus } from '../bus'

/** What the fake network does with a request: no answer, a timeout, or an answer. */
type Reply = 'down' | 'timeout' | { status?: number; data?: unknown }

/** The firewall as the fake network sees it: what every request gets, unless a test says otherwise. */
let firewall: Reply
const transport = vi.fn<(config: InternalAxiosRequestConfig) => Reply>()
const events: [string, unknown][] = []
const record = (type: string, event: unknown) => events.push([type, event])
const types = () => events.map(([type]) => type)
const calls = () => transport.mock.calls.map(([config]) => `${config.method} ${config.url}`)

function client() {
  const config: CreateAxiosDefaults = {
    baseURL: '/api',
    timeout: 15000,
    adapter: async (config) => {
      const reply = transport(config)
      if (reply === 'down') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
      if (reply === 'timeout') throw new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
      const { status = 200, data = {} } = reply
      const response = { status, data, headers: {}, config, statusText: '' }
      if (status >= 400) {
        throw new AxiosError('failed', AxiosError.ERR_BAD_RESPONSE, config, undefined, response)
      }
      return response
    },
  }
  const http = axios.create(config)
  const probeHttp = axios.create(config)
  const control = handleOutages(http, { probe: () => probeHttp.get('/probe') })
  return { http, ...control }
}

/** Settles what the fake network and the timers have done so far. */
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  // No jitter: the first check comes at once, the next ones after 1s, 2s, 4s…
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  firewall = { data: { ok: true } }
  transport.mockReset()
  transport.mockImplementation(() => firewall)
  events.length = 0
  bus.on('*', record)
})

afterEach(() => {
  bus.off('*', record)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('handleOutages', () => {
  it('passes answers through, errors included', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ status: 500, data: { errorMessage: 'no' } })
    await expect(http.get('/a')).rejects.toMatchObject({ response: { status: 500 } })
    await expect(http.get('/a')).resolves.toMatchObject({ data: { ok: true } })
    expect(types()).toEqual([])
  })

  it('sends a read again after a blip, unnoticed', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    const read = http.get('/a')
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['get /a', 'get /probe', 'get /a'])
    expect(types()).toEqual([])
  })

  it('checks with the probe, reports the outage and its checks, and sends the read at its end', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    await tick(0)
    expect(events).toContainEqual(['api:unreachable', { cause: 'unreachable' }])
    expect(events).toContainEqual(['api:retrying', { attempt: 1, nextAt: Date.now() + 1000 }])
    await tick(1000)
    expect(events).toContainEqual(['api:retrying', { attempt: 2, nextAt: Date.now() + 2000 }])
    firewall = { data: { ok: true } }
    await tick(2000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(types().at(-1)).toBe('api:restored')
    expect(calls()).toEqual(['get /a', 'get /probe', 'get /probe', 'get /probe', 'get /a'])
  })

  it('takes a 502 for an outage', async () => {
    const { http } = client()
    firewall = { status: 502 }
    const read = http.get('/a')
    await tick(1000)
    expect(events).toContainEqual(['api:unreachable', { cause: 'gateway' }])
    firewall = { data: { ok: true } }
    await tick(2000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('ends the outage on any answer of the probe', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down').mockReturnValueOnce({ status: 403 })
    const read = http.get('/a')
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(types()).toEqual([])
  })

  it('does not send a POST again that may have reached the firewall', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    await expect(http.post('/set', { a: 1 })).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    await tick(1000)
    expect(calls()).toEqual(['post /set', 'get /probe'])
  })

  it('reports the outage at once when a POST fails', async () => {
    const { http } = client()
    firewall = 'down'
    await expect(http.post('/set', { a: 1 })).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    await tick(0)
    expect(events[0]).toEqual(['api:unreachable', { cause: 'unreachable' }])
  })

  it('sends a POST marked retryable again', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    const search = http.post('/search', { current: 1 }, { retry: true })
    await tick(1000)
    await expect(search).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['post /search', 'get /probe', 'post /search'])
  })

  it('holds new reads during an outage, each sent once at its end, and refuses other requests unsent', async () => {
    const { http } = client()
    firewall = 'down'
    const first = http.get('/a', { params: { q: 1 } })
    await tick(0)
    const second = http.get('/a', { params: { q: 1 } })
    const other = http.get('/b')
    // A save held back could apply long after the user gave up on it.
    await expect(http.post('/set', { a: 1 })).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(calls()).toEqual(['get /a', 'get /probe'])

    firewall = { data: { ok: true } }
    transport.mockClear()
    await tick(1000)
    for (const { data } of await Promise.all([first, second, other])) {
      expect(data).toEqual({ ok: true })
    }
    expect(calls().sort()).toEqual(['get /a', 'get /a', 'get /b', 'get /probe'])
    expect(transport.mock.calls.filter(([{ params }]) => params?.q === 1)).toHaveLength(2)
  })

  it('lets go of a waiting read at once when it is cancelled, and does not send it later', async () => {
    const { http } = client()
    firewall = 'down'
    const sent = new AbortController()
    const held = new AbortController()
    const kept = http.get('/kept')
    const failedOnce = http.get('/sent', { signal: sent.signal }).catch((e: unknown) => e)
    await tick(0)
    const neverSent = http.get('/held', { signal: held.signal }).catch((e: unknown) => e)
    await tick(0)
    sent.abort()
    held.abort()
    await expect(failedOnce).resolves.toBeInstanceOf(CanceledError)
    await expect(neverSent).resolves.toBeInstanceOf(CanceledError)

    firewall = {}
    transport.mockClear()
    await tick(1000)
    await kept
    expect(calls()).toEqual(['get /probe', 'get /kept'])
  })

  it('waits for the next outage too when the firewall goes away again', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    await tick(0)
    // Back for the check only.
    transport.mockReturnValueOnce({})
    await tick(1000)
    await tick(1000)
    expect(calls().filter((call) => call === 'get /a')).toHaveLength(2)
    expect(types().filter((type) => type === 'api:unreachable')).toHaveLength(2)

    firewall = { data: { ok: true } }
    await tick(5000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('gives up on a read that fails twice on a firewall that answers', async () => {
    const { http } = client()
    transport.mockImplementation((config) =>
      config.url === '/broken' ? { status: 502 } : { data: {} }
    )
    const read = http.get('/broken').catch((error: unknown) => error)
    await tick(5000)
    await expect(read).resolves.toMatchObject({ response: { status: 502 } })
    expect(calls()).toEqual(['get /broken', 'get /probe', 'get /broken', 'get /probe'])
    // `api:restored` would make a page that shows the failure load again, and so on.
    expect(types()).toEqual([])
  })

  it('sends a read that timed out again once on a firewall that answers', async () => {
    const { http } = client()
    transport.mockImplementation((config) => (config.url === '/slow' ? 'timeout' : firewall))
    const read = http.get('/slow')
    const failed = read.catch((error: unknown) => error)
    await tick(1000)
    expect(await failed).toMatchObject({ code: 'ETIMEDOUT' })
    expect(calls()).toEqual(['get /slow', 'get /probe', 'get /slow', 'get /probe'])
    expect(types()).toEqual([])
  })

  it('carries a read that timed out over a drop too short for a check to fail', async () => {
    const { http } = client()
    // The connection is back by the time the read has timed out.
    transport.mockReturnValueOnce('timeout')
    const read = http.get('/rows')
    await tick(0)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['get /rows', 'get /probe', 'get /rows'])
    expect(types()).toEqual([])
  })

  it('does not tell of a failure on a firewall that answers, so that a page does not load again forever', async () => {
    const { http } = client()
    transport.mockImplementation((config) => (config.url === '/load' ? { status: 502 } : firewall))
    // As useLoadFailure: a failed load is tried again when the firewall is back.
    let failed = false
    const load = () =>
      http.post('/load').then(
        () => (failed = false),
        () => (failed = true)
      )
    const again = () => failed && void load()
    bus.on('api:restored', again)
    await load()
    await tick(5000)
    bus.off('api:restored', again)
    expect(calls()).toEqual(['post /load', 'get /probe'])
    expect(types()).toEqual([])
  })

  it('sends other requests as usual while a failed read has the firewall checked', async () => {
    const { http } = client()
    transport.mockImplementation((config) =>
      config.url === '/broken' ? { status: 504 } : firewall
    )
    const read = http.get('/broken').catch((error: unknown) => error)
    // No timer runs in between, so no check either.
    await expect(http.post('/save')).resolves.toMatchObject({ data: { ok: true } })
    await expect(http.get('/a')).resolves.toMatchObject({ data: { ok: true } })
    await tick(1000)
    await expect(read).resolves.toMatchObject({ response: { status: 504 } })
  })

  it('sends a read that timed out again when the firewall was down', async () => {
    const { http } = client()
    firewall = 'timeout'
    const read = http.get('/a')
    await tick(1000)
    expect(events).toContainEqual(['api:unreachable', { cause: 'timeout' }])
    firewall = { data: { ok: true } }
    await tick(2000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it.each([
    ['a timeout', 'timeout' as const],
    ['a 504', { status: 504 }],
    ['no answer', 'down' as const],
  ])('leaves %s of a slow action to its caller, and checks the firewall', async (_, reply) => {
    const { http } = client()
    transport.mockReturnValueOnce(reply)
    await expect(http.post('/sync', {}, { timeout: 120_000 })).rejects.toBeInstanceOf(AxiosError)
    await tick(5000)
    expect(calls()).toEqual(['post /sync', 'get /probe'])
    expect(types()).toEqual([])
  })

  it('sends a request that handles no answer itself, also during an outage', async () => {
    const { http } = client()
    // A poll during a reboot: it fails, and starts no outage.
    transport.mockReturnValueOnce('down')
    await expect(http.get('/status', { retry: false })).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })
    await tick(5000)
    expect(types()).toEqual([])

    // An outage that something else began does not hold it.
    firewall = 'down'
    void http.get('/a').catch(() => undefined)
    await tick(0)
    firewall = { data: { up: true } }
    await expect(http.get('/status', { retry: false })).resolves.toMatchObject({
      data: { up: true },
    })
  })

  it('begins an outage when a request that reports fails, and passes the failure on', async () => {
    const { http } = client()
    firewall = 'down'
    const first = http.get('/health', { retry: 'report' }).catch((error: unknown) => error)
    await tick(0)
    await expect(first).resolves.toMatchObject({ code: 'ERR_NETWORK' })
    expect(events[0]).toEqual(['api:unreachable', { cause: 'unreachable' }])

    // Sent during the outage too, and not again at its end.
    await expect(http.get('/health', { retry: 'report' })).rejects.toBeInstanceOf(AxiosError)
    firewall = { data: { up: true } }
    await tick(1000)
    expect(types().at(-1)).toBe('api:restored')
    expect(calls()).toEqual(['get /health', 'get /probe', 'get /health', 'get /probe'])
  })

  it('sends a request that reports again once when the check clears its failure', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    const glitch = http.get('/health', { retry: 'report' })
    await tick(0)
    await expect(glitch).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['get /health', 'get /probe', 'get /health'])

    transport.mockImplementation((config) => (config.url === '/health' ? 'timeout' : firewall))
    transport.mockClear()
    const broken = http.get('/health', { retry: 'report' }).catch((error: unknown) => error)
    await tick(1000)
    await expect(broken).resolves.toMatchObject({ code: 'ETIMEDOUT' })
    expect(calls()).toEqual(['get /health', 'get /probe', 'get /health', 'get /probe'])
    expect(types()).toEqual([])
  })

  it('sends other requests as usual until a check fails', async () => {
    const { http } = client()
    firewall = 'down'
    const health = http.get('/health', { retry: 'report' }).catch((error: unknown) => error)
    const read = http.get('/a')
    // No timer runs in between, so no check either: sent, not refused.
    await expect(http.post('/save')).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(calls()).toEqual(['get /health', 'get /a', 'post /save'])

    await tick(0)
    expect(types()).toContain('api:unreachable')
    await expect(health).resolves.toBeInstanceOf(AxiosError)
    await expect(http.post('/save')).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(calls().filter((call) => call === 'post /save')).toHaveLength(1)
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  /** A client whose requests to `/late` hang until `hangUp`, as dropped packets. */
  function hanging() {
    const hangUps: (() => void)[] = []
    const settings: CreateAxiosDefaults = {
      baseURL: '/api',
      timeout: 15000,
      adapter: async (config) => {
        if (config.url === '/late') {
          await new Promise<void>((resolve) => hangUps.push(resolve))
          throw new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
        }
        if (transport(config) === 'down')
          throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
        return { status: 200, data: {}, headers: {}, config, statusText: '' }
      },
    }
    const http = axios.create(settings)
    handleOutages(http, { probe: () => axios.create(settings).get('/probe') })
    return { http, hangUp: () => hangUps.shift()!(), sends: () => hangUps.length }
  }

  /** An outage that begins and ends while `late` is under way. */
  async function outageDuring(http: ReturnType<typeof hanging>['http'], late: () => unknown) {
    firewall = 'down'
    void http.get('/a').catch(() => undefined)
    await tick(1000)
    late()
    firewall = {}
    await tick(2000)
    expect(types().at(-1)).toBe('api:restored')
    events.length = 0
  }

  it('sends a read again once that fails after the outage it was sent in', async () => {
    const { http, hangUp, sends } = hanging()
    let failed: unknown
    // Sent before the outage showed, so not held.
    const read = http.get('/late').catch((error: unknown) => (failed = error))
    await outageDuring(http, () => undefined)
    transport.mockClear()

    hangUp()
    await tick(0)
    expect(sends()).toBe(1)
    hangUp()
    await tick(0)
    await read
    expect(failed).toBeInstanceOf(AxiosError)
    // Checked both times, and not sent a third time.
    expect(calls()).toEqual(['get /probe', 'get /probe'])
  })

  it('says once more that the firewall is back when a request fails after the outage it was sent in', async () => {
    const { http, hangUp } = hanging()
    let late!: Promise<unknown>
    await outageDuring(http, () => {
      late = http.post('/late', {}, { timeout: 120_000 }).catch((error: unknown) => error)
    })
    transport.mockClear()

    hangUp()
    await expect(late).resolves.toBeInstanceOf(AxiosError)
    // Only once its caller has the failure, and the firewall is known to answer.
    expect(types()).toEqual([])
    await tick(0)
    expect(calls()).toEqual(['get /probe'])
    expect(types()).toEqual(['api:restored'])

    // Not for what is sent on that: it would go on forever.
    transport.mockReturnValueOnce('down')
    await expect(http.post('/save')).rejects.toBeInstanceOf(AxiosError)
    await tick(1000)
    expect(types()).toEqual(['api:restored'])
  })

  it('shows another outage when a request fails in it that was sent in the one before', async () => {
    const { http, hangUp } = hanging()
    let late!: Promise<unknown>
    await outageDuring(http, () => {
      late = http.post('/late', {}, { timeout: 120_000 }).catch((error: unknown) => error)
    })

    firewall = 'down'
    hangUp()
    await late
    await tick(0)
    expect(types()).toEqual(['api:unreachable', 'api:retrying'])
  })

  it('takes a check that the browser gave up for no answer either way', async () => {
    const settings: CreateAxiosDefaults = {
      baseURL: '/api',
      adapter: async (config) => {
        const reply = transport(config)
        // As axios, when the page is left with a request under way.
        if (reply === 'timeout')
          throw new AxiosError('Request aborted', AxiosError.ECONNABORTED, config)
        if (reply === 'down') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
        return { status: 200, data: {}, headers: {}, config, statusText: '' }
      },
    }
    const http = axios.create(settings)
    handleOutages(http, { probe: () => axios.create(settings).get('/probe') })
    firewall = 'down'
    void http.get('/a').catch(() => undefined)
    await tick(0)
    expect(types()).toContain('api:unreachable')

    firewall = 'timeout'
    await tick(3000)
    expect(types()).not.toContain('api:restored')
  })

  it.each([
    ['sends a slow read again once when the firewall answers', { status: 502 }, 2],
    ['does not send a slow read again that timed out', 'timeout' as const, 1],
  ])('%s', async (_, reply, sends) => {
    const { http } = client()
    transport.mockImplementation((config) => (config.url === '/slow' ? reply : firewall))
    const read = http.get('/slow', { timeout: 60_000 }).catch((error: unknown) => error)
    await tick(1000)
    await expect(read).resolves.toBeInstanceOf(AxiosError)
    expect(calls().filter((call) => call === 'get /slow')).toHaveLength(sends)
    expect(types()).toEqual([])
  })

  it('carries a slow read over a drop too short for a check to fail', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ status: 502 })
    const read = http.get('/slow', { timeout: 60_000 })
    await tick(0)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it("leaves an outage to a slow read's caller", async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/slow', { timeout: 60_000 }).catch((error: unknown) => error)
    await tick(0)
    await expect(read).resolves.toMatchObject({ code: 'ERR_NETWORK' })
    expect(calls()).toEqual(['get /slow', 'get /probe'])
  })

  it('has a slow read marked retryable wait through an outage, sent before it or during it', async () => {
    const { http } = client()
    firewall = 'down'
    const settled = vi.fn()
    const options = { timeout: 30_000, retry: true }
    const before = http.get('/slow', options).finally(settled)
    await tick(0)
    const during = http.get('/slower', options).finally(settled)
    await tick(500)
    expect(settled).not.toHaveBeenCalled()
    expect(calls()).toEqual(['get /slow', 'get /probe'])
    firewall = { data: { ok: true } }
    await tick(500)
    await expect(before).resolves.toMatchObject({ data: { ok: true } })
    await expect(during).resolves.toMatchObject({ data: { ok: true } })
    expect(types().at(-1)).toBe('api:restored')
  })

  it('begins no outage when the firewall answers a request that reports with an error', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ status: 403 })
    await expect(http.get('/health', { retry: 'report' })).rejects.toMatchObject({
      response: { status: 403 },
    })
    await tick(5000)
    expect(calls()).toEqual(['get /health'])
  })

  it('checks at once on retryNow, and starts the waits over', async () => {
    const { http, retryNow } = client()
    firewall = 'down'
    const read = http.get('/a')
    await tick(1000)
    expect(calls()).toEqual(['get /a', 'get /probe', 'get /probe'])
    firewall = { data: { ok: true } }
    retryNow()
    await tick(0)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['get /a', 'get /probe', 'get /probe', 'get /probe', 'get /a'])
  })

  it('does nothing on retryNow without an outage', async () => {
    const { retryNow } = client()
    retryNow()
    await tick(0)
    expect(calls()).toEqual([])
  })
})
