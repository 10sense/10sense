import axios, {
  AxiosError,
  CanceledError,
  type AxiosProgressEvent,
  type CreateAxiosDefaults,
  type InternalAxiosRequestConfig,
} from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failInOutage, handleOutages } from '../apiOutage'
import { bus } from '../bus'

/** What the fake network does with a request: no answer, a timeout, or an answer. */
type Reply =
  | 'down'
  | 'timeout'
  | { status?: number; data?: unknown }
  /** A timeout after so many bytes of the answer, the last of them `stalled` ms before it. */
  | { timeoutAfter: number; stalled?: number; status?: number }

/** The firewall as the fake network sees it: what every request gets, unless a test says otherwise. */
let firewall: Reply
/** An answer that a test gives later: a request that is still on its way. */
type Pending = Promise<Reply>
const transport = vi.fn<(config: InternalAxiosRequestConfig) => Reply | Pending>()
const events: [string, unknown][] = []
const record = (type: string, event: unknown) => events.push([type, event])
/** What tells of an outage; `api:slow` tells of none, and is counted by `slow`. */
const types = () => events.map(([type]) => type).filter((type) => type !== 'api:slow')
/** How often the connection was found too slow for a request. */
const slow = () => events.filter(([type]) => type === 'api:slow').length
const calls = () => transport.mock.calls.map(([config]) => `${config.method} ${config.url}`)

/** Bytes of an answer coming in; with the status of the answer, as the browser tells it. */
const progress = (loaded: number, status?: number) =>
  ({ loaded, bytes: loaded, event: { target: { status } } }) as AxiosProgressEvent

function client() {
  const config: CreateAxiosDefaults = {
    baseURL: '/api',
    timeout: 15000,
    adapter: async (config) => {
      const reply = await transport(config)
      if (reply === 'down') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
      if (reply === 'timeout') throw new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
      if ('timeoutAfter' in reply) {
        config.onDownloadProgress?.(progress(reply.timeoutAfter, reply.status))
        await new Promise((resolve) => setTimeout(resolve, reply.stalled ?? 0))
        throw new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
      }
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
  const control = handleOutages(http, {
    probe: (_, timeout, signal) => probeHttp.get('/probe', { timeout, signal }),
    sameFirewall: (a, b) => a.headers.get('X-Firewall') === b.headers.get('X-Firewall'),
  })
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
    expect(slow()).toBe(0)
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

  it.each([
    ['an answer', { data: { ok: true } }],
    ['an error of the firewall', { status: 500 }],
  ])('ends a check on %s to another request: the firewall is not away', async (_, answer) => {
    const { http } = client()
    let check!: (reply: Reply) => void
    transport.mockImplementation((config) => {
      if (config.url === '/probe') return new Promise<Reply>((resolve) => (check = resolve))
      if (config.url === '/b') return answer
      return calls().length === 1 ? 'down' : firewall
    })
    const read = http.get('/a')
    await tick(0)
    await http.get('/b').catch(() => {})
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    // The check is given up; whatever it finds now, it is of an outage that is over.
    expect(transport.mock.calls[1]?.[0].signal).toMatchObject({ aborted: true })
    check('down')
    await tick(5000)
    expect(calls()).toEqual(['get /a', 'get /probe', 'get /b', 'get /a'])
    expect(types()).toEqual([])
  })

  it('ends an outage on the answer to a request that was sent in it', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    await tick(0)
    expect(types()).toContain('api:unreachable')
    firewall = { data: { ok: true } }
    await http.post('/log', {}, { retry: false })
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(types().at(-1)).toBe('api:restored')
    expect(calls()).toEqual(['get /a', 'get /probe', 'post /log', 'get /a'])
  })

  it.each([
    ['a read', 'get', undefined],
    ['a POST', 'post', undefined],
    ['a POST that is always sent', 'post', false],
  ] as const)(
    'fails %s that timed out while its answer came in, without a check and unsent again',
    async (_, method, retry) => {
      const { http } = client()
      const heard = vi.fn()
      transport.mockReturnValueOnce({ timeoutAfter: 4096 })
      const request = http.request({ method, url: '/large', retry, onDownloadProgress: heard })
      const failed = request.catch((error: unknown) => error)
      await tick(0)
      await expect(failed).resolves.toMatchObject({ code: 'ETIMEDOUT', config: { tooSlow: true } })
      await tick(5000)
      expect(calls()).toEqual([`${method} /large`])
      expect(types()).toEqual([])
      expect(slow()).toBe(1)
      // The caller still hears of the bytes itself.
      expect(heard).toHaveBeenCalledWith(progress(4096))
    }
  )

  it('checks the firewall when an answer broke off long before the time was up, and does not send the read again when it answers', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ timeoutAfter: 4096, stalled: 10_000 })
    const read = http.get('/large').catch((error: unknown) => error)
    await tick(11_000)
    await expect(read).resolves.toMatchObject({ code: 'ETIMEDOUT', config: { tooSlow: true } })
    expect(calls()).toEqual(['get /large', 'get /probe'])
    expect(types()).toEqual([])
    expect(slow()).toBe(1)
  })

  it('has a read whose answer broke off wait through the outage that follows', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ timeoutAfter: 4096, stalled: 10_000 })
    const read = http.get('/large')
    await tick(9000)
    firewall = 'down'
    await tick(2000)
    expect(types()).toContain('api:unreachable')
    firewall = { data: { ok: true } }
    await tick(5000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('does not take what a proxy says for the firewall for its answer', async () => {
    const { http } = client()
    let other!: InternalAxiosRequestConfig
    transport.mockImplementation((config) => {
      if (config.url !== '/b') return firewall
      other = config
      return new Promise<Reply>(() => {})
    })
    firewall = { status: 502 }
    const read = http.get('/a')
    void http.get('/b')
    await tick(0)
    expect(types()).toContain('api:unreachable')
    other.onDownloadProgress?.(progress(120, 502))
    expect(types()).not.toContain('api:restored')
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('ends an outage on the first bytes of an answer', async () => {
    const { http } = client()
    let slow!: InternalAxiosRequestConfig
    transport.mockImplementation((config) => {
      if (config.url !== '/slow') return firewall
      slow = config
      return new Promise<Reply>(() => {})
    })
    firewall = 'down'
    const read = http.get('/a')
    await tick(0)
    expect(types()).toContain('api:unreachable')
    void http.post('/slow', {}, { retry: false })
    await tick(0)
    firewall = { data: { ok: true } }
    slow.onDownloadProgress?.(progress(0, 200))
    expect(types()).not.toContain('api:restored')
    slow.onDownloadProgress?.(progress(512, 200))
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(types().at(-1)).toBe('api:restored')
  })

  it('does not take the answer of another firewall for that of the one that is away', async () => {
    const { http } = client()
    const to = (firewall: string) => ({ headers: { 'X-Firewall': firewall } })
    transport.mockImplementation((config) =>
      config.url === '/b' ? { data: { ok: true } } : firewall
    )
    firewall = 'down'
    const read = http.get('/a', to('one'))
    await tick(0)
    await http.post('/b', {}, { retry: false, ...to('two') })
    expect(types()).not.toContain('api:restored')
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('takes a check that fails while the page is left for no answer either way', async () => {
    const { http } = client()
    window.dispatchEvent(new Event('pagehide'))
    firewall = 'down'
    const read = http.get('/a')
    await tick(1000)
    expect(types()).toEqual([])
    // The page is shown again, from the browser's cache.
    window.dispatchEvent(new Event('pageshow'))
    await tick(1)
    expect(types()).toContain('api:unreachable')
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('checks an outage that began while the check of the one before was still on its way', async () => {
    const { http } = client()
    let check!: (reply: Reply) => void
    transport.mockImplementation((config) => {
      if (config.url !== '/probe') return firewall
      return calls().length === 2 ? new Promise<Reply>((resolve) => (check = resolve)) : firewall
    })
    firewall = 'down'
    const first = http.get('/a').catch((error: unknown) => error)
    await tick(0)
    firewall = { data: { ok: true } }
    await http.get('/b')
    await first
    firewall = 'down'
    const second = http.get('/c')
    await tick(0)
    // The old check comes back at last: the new outage has its own.
    check('down')
    await tick(0)
    expect(events).toContainEqual(['api:unreachable', { cause: 'unreachable' }])
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(second).resolves.toMatchObject({ data: { ok: true } })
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

  it.each([
    ['the usual timeout', undefined],
    ['a long one', { timeout: 60_000 }],
  ])(
    'treats a read that timed out on a firewall that answers as any failed one, with %s',
    async (_, options) => {
      const { http } = client()
      transport.mockReturnValueOnce('timeout')
      const once = http.get('/a', options)
      await tick(0)
      await expect(once).resolves.toMatchObject({ data: { ok: true } })
      expect(calls()).toEqual(['get /a', 'get /probe', 'get /a'])
      transport.mockClear()

      transport.mockImplementation((config) => (config.url === '/slow' ? 'timeout' : firewall))
      const read = http.get('/slow', options).catch((error: unknown) => error)
      await tick(60_000)
      await expect(read).resolves.toMatchObject({ code: 'ETIMEDOUT' })
      // Sent again once, not forever.
      expect(calls()).toEqual(['get /slow', 'get /probe', 'get /slow', 'get /probe'])
      expect(types()).toEqual([])
      // Each timeout that a check cleared: the firewall answers, the connection is slow.
      expect(slow()).toBe(3)
    }
  )

  it.each([
    ['a shorter timeout', 'timeout', 2500, 2500],
    ['a longer one', 'timeout', 60_000, 15000],
    ['a shorter one that failed otherwise', 'down', 2500, 15000],
  ] as const)(
    'gives the check after a request with %s the time it needs',
    async (_, reply, timeout, expected) => {
      const { http } = client()
      firewall = reply
      const read = http.get('/a', { timeout })
      await tick(1000)
      const checks = transport.mock.calls.slice(1).map(([config]) => config.timeout)
      // Only the first: the checks of the outage are as patient as ever.
      expect(checks).toEqual([expected, 15000])
      expect(slow()).toBe(0)
      firewall = {}
      await tick(2000)
      await read
    }
  )

  it('does not tell of a failure on a firewall that answers, so that a page does not load again forever', async () => {
    const { http } = client()
    transport.mockImplementation((config) => (config.url === '/load' ? { status: 502 } : firewall))
    // As a caller that loads again when the firewall is back.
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

  it('does not take a timeout that its caller cut short for a slow connection', async () => {
    const { http } = client()
    transport.mockImplementation((config) => {
      if (config.url === '/b') return { timeoutAfter: 512 }
      return calls().length === 1 ? 'timeout' : firewall
    })
    const read = http.get('/a', { timeout: 2500 })
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    const partial = http.get('/b', { timeout: 2500 }).catch((error: unknown) => error)
    await tick(1000)
    await expect(partial).resolves.toMatchObject({ config: { tooSlow: true } })
    expect(slow()).toBe(0)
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
    // It was away, not slow.
    expect(slow()).toBe(0)
  })

  it('fails a read that times out again after the outage that followed its first timeout', async () => {
    const { http } = client()
    firewall = 'timeout'
    const read = http.get('/a').catch((error: unknown) => error)
    await tick(1000)
    expect(types()).toContain('api:unreachable')
    // The firewall is back, but not for this read.
    transport.mockImplementation((config) => (config.url === '/a' ? 'timeout' : firewall))
    firewall = { data: { ok: true } }
    await tick(2000)
    await expect(read).resolves.toMatchObject({ code: 'ETIMEDOUT', config: { timedOut: true } })
    await tick(5000)
    // Sent twice in all; its second timeout still has the firewall checked.
    expect(calls().filter((call) => call === 'get /a')).toHaveLength(2)
    expect(calls().at(-1)).toBe('get /probe')
    expect(types().filter((type) => type === 'api:unreachable')).toHaveLength(1)
  })

  it('sends a read again after every outage that it did not time out in', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    await tick(0)
    transport.mockImplementation((config) =>
      config.url === '/a' && calls().length < 6 ? 'down' : { data: { ok: true } }
    )
    await tick(5000)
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

  it('sends a POST whose caller handles no answer itself, also during an outage', async () => {
    const { http } = client()
    // It fails, and starts no outage.
    transport.mockReturnValueOnce('down')
    await expect(http.post('/start', {}, { retry: false })).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })
    await tick(5000)
    expect(types()).toEqual([])

    // An outage that something else began does not hold it.
    firewall = 'down'
    void http.get('/a').catch(() => undefined)
    await tick(0)
    firewall = { data: { up: true } }
    await expect(http.post('/start', {}, { retry: false })).resolves.toMatchObject({
      data: { up: true },
    })
  })

  it('has a read wait whatever its `retry` says', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a', { retry: false })
    await tick(0)
    expect(types()).toContain('api:unreachable')
    firewall = { data: { ok: true } }
    await tick(1000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('sends other requests as usual until a check fails', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    // No timer runs in between, so no check either: sent, not refused.
    await expect(http.post('/save')).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(calls()).toEqual(['get /a', 'post /save'])

    await tick(0)
    expect(types()).toContain('api:unreachable')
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

  /** An outage that begins and ends while what `late` sends is under way. */
  async function outageDuring(http: ReturnType<typeof hanging>['http'], late: () => unknown) {
    late()
    firewall = 'down'
    void http.get('/a').catch(() => undefined)
    await tick(1000)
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
        const reply = await transport(config)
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

  it('has a read with a long timeout wait through an outage, sent before it or during it', async () => {
    const { http } = client()
    firewall = 'down'
    const settled = vi.fn()
    const options = { timeout: 30_000 }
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

  it('fails a caller that must not wait, while the read itself waits', async () => {
    const { http } = client()
    firewall = 'down'
    const read = http.get('/a')
    await expect(Promise.all([failInOutage(read), tick(0)])).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })
    // Also when the outage is on already.
    await expect(Promise.all([failInOutage(http.get('/b')), tick(1000)])).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })
    firewall = { data: { ok: true } }
    await tick(2000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    await expect(failInOutage(http.get('/a'))).resolves.toMatchObject({ data: { ok: true } })
  })

  it('waits for the outcome of a check in failInOutage: the firewall may answer it', async () => {
    const { http } = client()
    firewall = 'down'
    void http.get('/a')
    await tick(0)
    const seen = vi.fn()
    void failInOutage(http.get('/b')).then(
      () => seen('answered'),
      () => seen('failed')
    )
    // The next check begins, and is answered.
    firewall = { data: { ok: true } }
    await tick(1000)
    expect(events).toContainEqual(['api:retrying', { attempt: 1, nextAt: null }])
    expect(seen).toHaveBeenCalledExactlyOnceWith('answered')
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
