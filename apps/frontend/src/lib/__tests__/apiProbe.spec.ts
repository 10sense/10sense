import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError } from 'axios'
import { bus } from '../bus'

vi.mock('../mode', () => ({ multiMode: false, pluginMode: false }))

/** What the requests of the app get; the check goes by `fetch` below. */
let app: 'down' | 'timeout' | 'up' = 'up'
// In a list, so that the check keeps to the fetch adapter (see `probeHttp` in
// ../api). Set before api.ts creates its clients, which copy the defaults.
axios.defaults.adapter = [
  async (config) => {
    if (app === 'down') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    if (app === 'timeout') throw new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
    return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
  },
]
const { getJson } = await import('../api')

const read = (timeout?: number) =>
  getJson('/diagnostics/system/system_information', undefined, undefined, { timeout })

const fetched = vi.fn<(request: Request) => Promise<Response>>()
const events: [string, unknown][] = []
const record = (type: string, event: unknown) => events.push([type, event])

/** The status is in, the rest is held up by the link. */
const statusOnly = (status: number) => new Response(new ReadableStream(), { status })

/** No status comes, until the request is given up. */
const silent = ({ signal }: Request) =>
  new Promise<Response>((_, reject) =>
    signal.addEventListener('abort', () => reject(signal.reason as Error))
  )

/** Lets the timers run, and what the fetch adapter does between them. */
async function tick(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms)
  for (let i = 0; i < 20; i++) await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  app = 'up'
  events.length = 0
  fetched.mockReset()
  vi.stubGlobal('fetch', fetched)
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
  bus.on('*', record)
})

afterEach(() => {
  bus.off('*', record)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the check whether the firewall answers', () => {
  it('is answered by the status alone, and gives up the rest', async () => {
    app = 'down'
    fetched.mockImplementation(async () => {
      app = 'up'
      return statusOnly(200)
    })
    const pending = read()
    await tick()
    await expect(pending).resolves.toEqual({})
    expect(fetched).toHaveBeenCalledOnce()
    expect(fetched.mock.calls[0]?.[0].url).toMatch(/\/api\/diagnostics\/system\/system_time$/)
    expect(fetched.mock.calls[0]?.[0].signal.aborted).toBe(true)
    expect(events).toEqual([])
  })

  it('takes a 502 without its body for no answer', async () => {
    app = 'down'
    fetched.mockResolvedValueOnce(statusOnly(502))
    const pending = read()
    await tick(0)
    expect(events).toContainEqual(['api:unreachable', { cause: 'gateway' }])
    app = 'up'
    fetched.mockImplementation(async () => statusOnly(200))
    await tick(1000)
    await expect(pending).resolves.toEqual({})
  })

  it('times out when no status comes', async () => {
    app = 'timeout'
    fetched.mockImplementation(silent)
    const pending = read(2500)
    await tick(2499)
    expect(events).toEqual([])
    await tick(1)
    expect(events).toContainEqual(['api:unreachable', { cause: 'timeout' }])
    app = 'up'
    fetched.mockImplementation(async () => statusOnly(200))
    await tick(1000)
    await expect(pending).resolves.toEqual({})
  })
})
