import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { transportFailure } from './apiErrors'
import { bus, type OutageCause } from './bus'

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Whether the request may be sent again after it failed on the way to the
     * firewall. By default only reads (GET, HEAD, OPTIONS) are: a POST that got
     * no answer may still have reached the firewall, and sending it again could
     * apply it twice.
     */
    retry?: boolean
  }
}

export interface RetryOptions {
  /** A cheap GET that tells whether the firewall answers, when no request waits to be sent. */
  probe: string
  /** The first wait (ms). It doubles with each failed check, up to `maxDelay`. */
  baseDelay?: number
  maxDelay?: number
}

export interface OutageControl {
  /** Checks now, and starts the waits from the beginning again. */
  retryNow(): void
}

type Config = InternalAxiosRequestConfig

interface Waiter {
  config: Config
  resolve(response: AxiosResponse): void
  reject(error: unknown): void
}

/** Requests that wait for the firewall, the same ones merged into one. */
interface Parked {
  config: Config
  waiters: Waiter[]
}

const isRead = (config: Config) => ['get', 'head', 'options'].includes(config.method ?? 'get')

let unique = 0
/** Requests with the same key get the same answer. A body that isn't text is never merged. */
function keyOf(config: Config): string {
  const { data } = config
  if (data !== undefined && typeof data !== 'string') return `unique:${++unique}`
  return JSON.stringify([
    config.method,
    config.url,
    config.params ?? null,
    data ?? null,
    config.headers.get('X-Instance-Id') ?? null,
  ])
}

/** The answer as the waiter's own: transforms and interceptors change it per request. */
const responseFor = (response: AxiosResponse, { config }: Waiter): AxiosResponse => ({
  ...response,
  config,
})

function errorFor(error: unknown, { config }: Waiter): unknown {
  if (!(error instanceof AxiosError)) return error
  const response = error.response && { ...error.response, config }
  return new AxiosError(error.message, error.code, config, error.request, response)
}

/**
 * Carries the requests of `http` through an outage of the firewall's API,
 * which shows as a request that fails on the way (see `transportFailure`):
 *
 * - A read that fails so is not passed on: it waits, and is sent again when
 *   the firewall answers. Its caller only sees it take longer.
 * - Any other request fails as before (it may have reached the firewall).
 * - During the outage, new reads wait at once; other new requests wait until
 *   it ends, then go out (they were never sent).
 * - The oldest waiting request is sent again after 1s, 2s, 4s… (at most 30s,
 *   ±20%). When the firewall answers it, the others follow.
 *
 * A single failure that the first check clears goes unnoticed. Otherwise the
 * bus carries `api:unreachable`, `api:retrying` per check and `api:restored`,
 * for the app shell. A request with its own, longer timeout is a slow action:
 * when that times out it is not taken for an outage.
 *
 * Works as the client's adapter, where a request goes out: what waits is sent
 * again as it was, without running the interceptors (session, CSRF) twice.
 */
export function retryOutages(http: AxiosInstance, options: RetryOptions): OutageControl {
  const send = axios.getAdapter(http.defaults.adapter)
  const baseDelay = options.baseDelay ?? 1000
  const maxDelay = options.maxDelay ?? 30_000

  const parked = new Map<string, Parked>()
  let outage: { cause: OutageCause; shown: OutageCause | null } | null = null
  /** The request that began the outage: the probe goes out like it (base URL, instance). */
  let template: Config | null = null
  let attempt = 0
  let checking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let ended: Promise<void> = Promise.resolve()
  let end = () => {}

  const retryable = (config: Config) => config.retry ?? isRead(config)

  /** Why `error` means an outage, or null when it is the caller's to handle. */
  function outageCause(error: unknown, config: Config): OutageCause | null {
    const cause = transportFailure(error)
    if (cause === 'timeout' && (config.timeout ?? 0) > (http.defaults.timeout ?? 0)) return null
    return cause
  }

  function park(config: Config): Promise<AxiosResponse> {
    return new Promise((resolve, reject) => {
      const key = keyOf(config)
      const entry = parked.get(key) ?? { config, waiters: [] }
      entry.waiters.push({ config, resolve, reject })
      parked.set(key, entry)
    })
  }

  function begin(cause: OutageCause, config: Config) {
    template = config
    if (outage) return
    outage = { cause, shown: null }
    ended = new Promise((resolve) => (end = resolve))
    attempt = 0
    schedule()
  }

  function schedule() {
    clearTimeout(timer)
    const delay = Math.min(maxDelay, baseDelay * 2 ** attempt) * (0.8 + Math.random() * 0.4)
    timer = setTimeout(() => void check(), delay)
    if (outage?.shown) bus.emit('api:retrying', { attempt, nextAt: Date.now() + delay })
  }

  function probe(): Config {
    const headers = new AxiosHeaders(template?.headers)
    headers.delete('Content-Type')
    return {
      ...template,
      headers,
      method: 'get',
      url: options.probe,
      data: undefined,
      params: undefined,
      signal: undefined,
      timeout: http.defaults.timeout,
    }
  }

  /** Sends the oldest waiting request (or the probe): an answer ends the outage. */
  async function check() {
    if (!outage || checking) return
    clearTimeout(timer)
    checking = true
    if (outage.shown) bus.emit('api:retrying', { attempt, nextAt: null })
    const [key, head] = parked.entries().next().value ?? []
    const config = head?.config ?? probe()
    let cause: OutageCause | null = null
    try {
      const response = await send(config)
      if (key && head) {
        parked.delete(key)
        head.waiters.forEach((waiter) => waiter.resolve(responseFor(response, waiter)))
      }
    } catch (error) {
      cause = outageCause(error, config)
      // Any answer, also an error, shows that the firewall is back.
      if (!cause && key && head) {
        parked.delete(key)
        head.waiters.forEach((waiter) => waiter.reject(errorFor(error, waiter)))
      }
    } finally {
      checking = false
    }
    if (!cause) return restore()
    attempt++
    outage.cause = cause
    if (outage.shown !== cause) {
      outage.shown = cause
      bus.emit('api:unreachable', { cause })
    }
    schedule()
  }

  function restore() {
    clearTimeout(timer)
    outage = null
    attempt = 0
    end()
    const waiting = [...parked.values()]
    parked.clear()
    for (const { config, waiters } of waiting) {
      adapter(config).then(
        (response) => waiters.forEach((waiter) => waiter.resolve(responseFor(response, waiter))),
        (error: unknown) => waiters.forEach((waiter) => waiter.reject(errorFor(error, waiter)))
      )
    }
    bus.emit('api:restored')
  }

  async function adapter(config: Config): Promise<AxiosResponse> {
    while (outage) {
      if (retryable(config)) return park(config)
      await ended
    }
    try {
      return await send(config)
    } catch (error) {
      const cause = outageCause(error, config)
      if (!cause) throw error
      begin(cause, config)
      if (retryable(config)) return park(config)
      throw error
    }
  }

  http.defaults.adapter = adapter

  function retryNow() {
    if (!outage || checking) return
    attempt = 0
    void check()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', retryNow)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') retryNow()
    })
  }

  return { retryNow }
}
