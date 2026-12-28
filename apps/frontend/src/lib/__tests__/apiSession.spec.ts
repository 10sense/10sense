import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { isDenied } from '../apiErrors'

// Plugin mode: the API is reached through the login session.
vi.mock('../mode', () => ({ multiMode: false, pluginMode: true }))

interface Reply {
  status?: number
  data?: unknown
  headers?: Record<string, string>
}

// The real axios client, with only its transport replaced.
const transport = vi.fn<(config: InternalAxiosRequestConfig) => Reply>()
const json = { 'content-type': 'application/json; charset=UTF-8' }
const html = { 'content-type': 'text/html; charset=UTF-8' }
const session = (csrf = 'token-1'): Reply => ({
  data: { username: 'root', csrf, password_change_required: '0' },
  headers: json,
})
const signedOut: Reply = { status: 401, data: { message: 'Not signed in' }, headers: json }

let api: typeof import('../api')
let bus: typeof import('../bus').bus

beforeAll(async () => {
  axios.defaults.adapter = async (config) => {
    const { status = 200, data = {}, headers = {} } = transport(config)
    const response = { status, data, headers, config, statusText: '' }
    if (status >= 400) throw new AxiosError('failed', undefined, config, undefined, response)
    return response
  }
  // Imported afterwards: axios.create() copies the defaults.
  api = await import('../api')
  bus = (await import('../bus')).bus
})

beforeEach(() => {
  setActivePinia(createPinia())
  transport.mockReset()
})

const calls = () => transport.mock.calls.map(([config]) => `${config.method} ${config.url}`)
const header = (index: number) => transport.mock.calls[index]![0].headers.get('X-CSRFToken')

describe('plugin mode', () => {
  it('sends the session CSRF token with a POST, reading it once', async () => {
    transport
      .mockReturnValueOnce(session())
      .mockReturnValue({ data: { result: 'saved' }, headers: json })

    await api.postJson('/tensense/settings/set', {})
    await api.postJson('/tensense/settings/set', {})

    expect(calls()).toEqual([
      'get /tensense/session/get',
      'post /tensense/settings/set',
      'post /tensense/settings/set',
    ])
    expect(header(1)).toBe('token-1')
    expect(header(2)).toBe('token-1')
  })

  it('sends no token with a GET', async () => {
    transport.mockReturnValue({ data: {}, headers: json })
    await api.getJson('/tensense/settings/get')
    expect(calls()).toEqual(['get /tensense/settings/get'])
    expect(header(0)).toBeUndefined()
  })

  it("undoes the HTML escaping of a stream's events", async () => {
    const line = 'data: {"line":"client &lt;10.0.0.5&gt; GET /x?a=1&amp;b=2 &amp;lt;"}\n\n'
    vi.stubGlobal('fetch', async () => new Response(line))
    // Node's Request takes no relative URL, the browser's does.
    const Native = Request
    vi.stubGlobal(
      'Request',
      class extends Native {
        constructor(input: RequestInfo | URL, init?: RequestInit) {
          super(typeof input === 'string' ? new URL(input, location.href) : input, init)
        }
      }
    )
    const events: string[] = []
    await api.streamEvents(
      '/diagnostics/cpu_usage/stream',
      (data) => events.push(data),
      new AbortController().signal
    )
    vi.unstubAllGlobals()
    expect(events).toEqual(['{"line":"client <10.0.0.5> GET /x?a=1&b=2 &lt;"}'])
  })

  it('undoes the HTML escaping of JSON, keys and values, in one pass', async () => {
    transport.mockReturnValue({
      data: { 'a&lt;b': ['x &amp; y', '&amp;lt;', 3, null, { k: '&gt;' }] },
      headers: json,
    })
    expect(await api.getJson('/tensense/settings/get')).toEqual({
      'a<b': ['x & y', '&lt;', 3, null, { k: '>' }],
    })
  })

  it('leaves text answers as they are', async () => {
    transport.mockReturnValue({ data: 'a &amp; b', headers: { 'content-type': 'text/plain' } })
    expect(await api.getJson('/tensense/settings/get')).toBe('a &amp; b')
  })

  it('reads the redirect to the login page as a lost session', async () => {
    const lost = vi.fn()
    bus.on('session:lost', lost)
    transport
      .mockReturnValueOnce({ data: '<!doctype html>', headers: html })
      .mockReturnValueOnce(signedOut)

    const error = await api.getJson('/core/firmware/info').catch((e: unknown) => e)

    expect((error as AxiosError).response?.status).toBe(401)
    expect(isDenied(error)).toBe(false)
    expect(lost).toHaveBeenCalledOnce()
    bus.off('session:lost', lost)
  })

  it('reads the redirect with a session as a missing privilege', async () => {
    const lost = vi.fn()
    bus.on('session:lost', lost)
    transport
      .mockReturnValueOnce({ data: '<!doctype html>', headers: html })
      .mockReturnValueOnce(session())

    const error = await api.getJson('/core/firmware/info').catch((e: unknown) => e)

    expect(isDenied(error)).toBe(true)
    expect(lost).not.toHaveBeenCalled()
    bus.off('session:lost', lost)
  })

  it('takes a 403 with a page for a missing privilege, not for a CSRF token to read again', async () => {
    transport
      .mockReturnValueOnce(session())
      .mockReturnValueOnce({ status: 403, data: '', headers: html })

    const error = await api.postSearch('/auth/user/search').catch((e: unknown) => e)

    expect(isDenied(error)).toBe(true)
    expect(calls()).toEqual(['get /tensense/session/get', 'post /auth/user/search'])
  })

  it('reads the token again after a 403 and retries once', async () => {
    transport
      .mockReturnValueOnce(session('old'))
      .mockReturnValueOnce({ status: 403, headers: json })
      .mockReturnValueOnce(session('new'))
      .mockReturnValueOnce({ data: { result: 'saved' }, headers: json })

    expect(await api.postJson('/tensense/settings/set', {})).toEqual({ result: 'saved' })
    expect(header(1)).toBe('old')
    expect(header(3)).toBe('new')
  })

  it('gives up after one retry', async () => {
    transport
      .mockReturnValueOnce(session())
      .mockReturnValueOnce({ status: 403, headers: json })
      .mockReturnValueOnce(session())
      .mockReturnValueOnce({ status: 403, headers: json })

    const error = await api.postJson('/tensense/settings/set', {}).catch((e: unknown) => e)
    expect((error as AxiosError).response?.status).toBe(403)
    expect(transport).toHaveBeenCalledTimes(4)
  })

  it('does not raise the API-key warning for a 401', async () => {
    const unauthorized = vi.fn()
    bus.on('api:unauthorized', unauthorized)
    transport.mockReturnValue(signedOut)
    await api.getJson('/tensense/session/get').catch(() => undefined)
    expect(unauthorized).not.toHaveBeenCalled()
    bus.off('api:unauthorized', unauthorized)
  })

  it('goes to the login page when a POST finds the session gone', async () => {
    const lost = vi.fn()
    bus.on('session:lost', lost)
    transport
      .mockReturnValueOnce(session())
      .mockReturnValueOnce(signedOut)
      .mockReturnValueOnce(signedOut)
    await expect(api.postJson('/tensense/account/password', {})).rejects.toThrow()
    expect(lost).toHaveBeenCalledOnce()
    bus.off('session:lost', lost)
  })

  it('says once that the session is gone when a POST is redirected', async () => {
    const lost = vi.fn()
    bus.on('session:lost', lost)
    transport
      .mockReturnValueOnce(session())
      .mockReturnValueOnce({ data: '<!doctype html>', headers: html })
      .mockReturnValue(signedOut)
    await expect(api.postJson('/tensense/settings/set', {})).rejects.toThrow()
    expect(lost).toHaveBeenCalledOnce()
    expect(transport).toHaveBeenCalledTimes(3)
    bus.off('session:lost', lost)
  })

  it('has a search wait through an outage for its session too', async () => {
    vi.useFakeTimers()
    transport
      .mockImplementationOnce((config) => {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
      })
      .mockImplementation((config) =>
        config.url === '/tensense/session/get' ? session() : { data: {}, headers: json }
      )
    const search = api.postSearch('/auth/user/search')
    await vi.advanceTimersByTimeAsync(10_000)
    await expect(search).resolves.toEqual({})
    expect(header(transport.mock.calls.length - 1)).toBe('token-1')
    vi.useRealTimers()
  })

  it('fails a session request that is answered with a page, without waiting for itself', async () => {
    transport.mockReturnValue({ data: '<html></html>', headers: html })
    await expect(api.getJson('/tensense/session/get')).rejects.toThrow()
    expect(transport).toHaveBeenCalledOnce()
  })
})

describe('plugin mode in an outage', () => {
  const PROBE = '/diagnostics/system/system_time'
  /** What each path answers; a function to change it as the test goes. */
  let replies: Record<string, () => Reply>
  const down: Reply = { status: 502 }
  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
  const lost = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    replies = {}
    transport.mockImplementation(({ url }) => replies[url!]?.() ?? { data: {}, headers: json })
    lost.mockReset()
    bus.on('session:lost', lost)
  })
  afterEach(() => {
    bus.off('session:lost', lost)
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  /** The path does not get through the first time. */
  const once = (then: Reply) => {
    let first = true
    return () => {
      if (!first) return then
      first = false
      return down
    }
  }

  it('unescapes the answer of a read that was sent again once', async () => {
    replies['/tensense/settings/get'] = once({ data: { a: '&amp;lt;' }, headers: json })
    const read = api.getJson('/tensense/settings/get')
    await tick()
    await expect(read).resolves.toEqual({ a: '&lt;' })
  })

  it('takes the login page for an answer of the check, and no lost session', async () => {
    replies['/tensense/settings/get'] = once({ data: { a: 1 }, headers: json })
    replies[PROBE] = () => ({ data: '<!doctype html>', headers: html })
    const read = api.getJson('/tensense/settings/get')
    await tick()
    await expect(read).resolves.toEqual({ a: 1 })
    expect(lost).not.toHaveBeenCalled()
    expect(calls()).not.toContain('get /tensense/session/get')
  })

  it('has a guard hear at once that nothing answers, and the session arrive later', async () => {
    let up = false
    replies['/tensense/session/get'] = replies[PROBE] = () => (up ? session() : down)
    // Imported here, as the API client that it brings along.
    const store = (await import('@/store/sessionStore')).useSessionStore()
    const asked = store.ensure().catch((error: unknown) => error)
    await tick()
    await expect(asked).resolves.toBeInstanceOf(AxiosError)
    up = true
    await tick(1000)
    expect(store.status).toBe('signedIn')
  })

  it('refuses a write whose session request finds the firewall away, and does not send it later', async () => {
    let up = false
    replies['/tensense/session/get'] = replies[PROBE] = () => (up ? session() : down)
    const write = api.postJson('/tensense/settings/set').catch((error: unknown) => error)
    await tick()
    await expect(write).resolves.toMatchObject({ code: 'ERR_NETWORK' })
    up = true
    await tick(5000)
    expect(calls()).not.toContain('post /tensense/settings/set')
  })

  it('refuses a write without asking for the session', async () => {
    let up = false
    replies['/tensense/settings/get'] = replies[PROBE] = () => (up ? { headers: json } : down)
    const read = api.getJson('/tensense/settings/get')
    await tick()
    transport.mockClear()
    await expect(api.postJson('/tensense/settings/set')).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })
    expect(calls()).toEqual([])
    up = true
    await tick(1000)
    await read
  })

  it("fails a search with its session request's error, not with the session as its answer", async () => {
    let asked = 0
    // Broken twice, then it answers: a third request would be the search's.
    replies['/tensense/session/get'] = () => (++asked > 2 ? session() : down)
    const search = api.postSearch('/auth/priv/search').catch((error: unknown) => error)
    await tick(1000)
    await expect(search).resolves.toMatchObject({ response: { status: 502 } })
    expect(asked).toBe(2)
    expect(calls()).not.toContain('post /auth/priv/search')
  })
})
