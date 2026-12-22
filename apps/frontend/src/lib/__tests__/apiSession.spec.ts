import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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

    expect((error as AxiosError).response?.status).toBe(403)
    expect(lost).not.toHaveBeenCalled()
    bus.off('session:lost', lost)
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
