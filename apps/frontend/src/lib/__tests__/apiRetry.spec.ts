import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { retryOutages } from '../apiRetry'
import { bus } from '../bus'

/** What the fake network does with a request: no answer, or an answer. */
type Reply = 'down' | { status?: number; data?: unknown }

const transport = vi.fn<(config: InternalAxiosRequestConfig) => Reply>()
const events: [string, unknown][] = []
const record = (type: string, event: unknown) => events.push([type, event])
const types = () => events.map(([type]) => type)
const calls = () => transport.mock.calls.map(([config]) => `${config.method} ${config.url}`)

function client() {
  const http = axios.create({
    baseURL: '/api',
    timeout: 15000,
    adapter: async (config) => {
      const reply = transport(config)
      if (reply === 'down') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
      const { status = 200, data = {} } = reply
      const response = { status, data, headers: {}, config, statusText: '' }
      if (status >= 400) {
        throw new AxiosError('failed', AxiosError.ERR_BAD_RESPONSE, config, undefined, response)
      }
      return response
    },
  })
  const control = retryOutages(http, { probe: '/probe' })
  return { http, ...control }
}

/** Settles what the fake network and the timers have done so far. */
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  // No jitter: the waits are 1s, 2s, 4s…
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  transport.mockReset()
  transport.mockReturnValue({ data: { ok: true } })
  events.length = 0
  bus.on('*', record)
})

afterEach(() => {
  bus.off('*', record)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('retryOutages', () => {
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
    expect(calls()).toEqual(['get /a', 'get /a'])
    expect(types()).toEqual(['api:restored'])
  })

  it('reports an outage, its checks, and its end', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down').mockReturnValueOnce('down').mockReturnValueOnce('down')
    const read = http.get('/a')
    await tick(1000)
    expect(events).toContainEqual(['api:unreachable', { cause: 'unreachable' }])
    expect(events).toContainEqual(['api:retrying', { attempt: 1, nextAt: Date.now() + 2000 }])
    await tick(2000)
    expect(events).toContainEqual(['api:retrying', { attempt: 2, nextAt: Date.now() + 4000 }])
    await tick(4000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(types().at(-1)).toBe('api:restored')
    expect(calls()).toHaveLength(4)
  })

  it('takes a 502 for an outage', async () => {
    const { http } = client()
    transport.mockReturnValueOnce({ status: 502 }).mockReturnValueOnce({ status: 502 })
    const read = http.get('/a')
    await tick(1000)
    expect(events).toContainEqual(['api:unreachable', { cause: 'gateway' }])
    await tick(2000)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
  })

  it('does not send a POST again that may have reached the firewall', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    await expect(http.post('/set', { a: 1 })).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    await tick(1000)
    // The firewall is checked with the probe instead.
    expect(calls()).toEqual(['post /set', 'get /probe'])
  })

  it('sends a POST marked retryable again', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    const search = http.post('/search', { current: 1 }, { retry: true })
    await tick(1000)
    await expect(search).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toEqual(['post /search', 'post /search'])
  })

  it('holds new requests during an outage, and merges the same reads', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down')
    const first = http.get('/a', { params: { q: 1 } })
    await tick(0)
    const second = http.get('/a', { params: { q: 1 } })
    const other = http.get('/b')
    const save = http.post('/set', { a: 1 })
    await tick(0)
    expect(calls()).toEqual(['get /a'])

    await tick(1000)
    const [a1, a2, b, saved] = await Promise.all([first, second, other, save])
    expect(a1.data).toEqual({ ok: true })
    expect(a2.data).toEqual({ ok: true })
    // Each caller gets its own response, with its own config.
    expect(a1).not.toBe(a2)
    expect(a1.config).not.toBe(a2.config)
    expect(b.status).toBe(200)
    expect(saved.status).toBe(200)
    expect(calls().sort()).toEqual(['get /a', 'get /a', 'get /b', 'post /set'])
  })

  it('ends the outage on any answer, and passes an error answer on', async () => {
    const { http } = client()
    transport.mockReturnValueOnce('down').mockReturnValueOnce({ status: 403 })
    const read = http.get('/a')
    const failed = read.catch((error: unknown) => error)
    await tick(1000)
    expect(await failed).toMatchObject({ response: { status: 403 } })
    expect(types()).toEqual(['api:restored'])
  })

  it('leaves the timeout of a slow action to its caller', async () => {
    const { http } = client()
    transport.mockImplementationOnce((config) => {
      throw new AxiosError('timeout', AxiosError.ECONNABORTED, config)
    })
    await expect(http.get('/slow', { timeout: 60000 })).rejects.toMatchObject({
      code: 'ECONNABORTED',
    })
    await tick(5000)
    expect(calls()).toEqual(['get /slow'])
    expect(types()).toEqual([])
  })

  it('checks at once on retryNow, and starts the waits over', async () => {
    const { http, retryNow } = client()
    transport.mockReturnValueOnce('down').mockReturnValueOnce('down').mockReturnValueOnce('down')
    const read = http.get('/a')
    await tick(1000 + 2000)
    expect(calls()).toHaveLength(3)
    retryNow()
    await tick(0)
    await expect(read).resolves.toMatchObject({ data: { ok: true } })
    expect(calls()).toHaveLength(4)
  })

  it('does nothing on retryNow without an outage', async () => {
    const { retryNow } = client()
    retryNow()
    await tick(0)
    expect(calls()).toEqual([])
  })
})
