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
     * What happens when the request fails on the way to the firewall:
     * - true: it waits through the outage and is sent again;
     * - false: its caller handles no answer itself (a poll that watches the
     *   firewall go down and come back). It is always sent, its failure is
     *   passed on, and it starts no outage;
     * - 'report': as false, but its failure starts an outage (the health check),
     *   which holds other requests only once a check has failed too.
     *
     * By default reads wait and other requests fail (a POST that got no answer
     * may still have reached the firewall: sending it again could apply it
     * twice). A request with its own longer timeout is a slow action, whose
     * caller handles no answer itself, as with 'report'.
     */
    retry?: boolean | 'report'
  }
}

/** The wait after the first failed check (ms). It doubles with each further one, up to `MAX_DELAY`. */
const BASE_DELAY = 1000
const MAX_DELAY = 5000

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
  /**
   * The timeout of a request that was sent. If the firewall answers the first
   * check, it was only slow: the request fails with this rather than being sent
   * again, which would time out again.
   */
  timedOut?: unknown
}

/** A request that changes nothing on the firewall. */
export const isRead = (method?: string) => ['get', 'head', 'options'].includes(method ?? 'get')

/** Requests with the same key get the same answer. A body that isn't text is never merged. */
function keyOf(config: Config): string | symbol {
  const { data } = config
  if (data !== undefined && typeof data !== 'string') return Symbol()
  return JSON.stringify([
    config.method,
    config.url,
    config.params ?? null,
    data ?? null,
    config.headers.get('X-Instance-Id') ?? null,
  ])
}

/** The answer as the waiter's own: transforms and interceptors change it per request. */
function settle(answer: Promise<AxiosResponse>, { config, resolve, reject }: Waiter) {
  answer.then(
    (response) => resolve({ ...response, config }),
    (error: unknown) => {
      if (!(error instanceof AxiosError)) return reject(error)
      const response = error.response && { ...error.response, config }
      reject(new AxiosError(error.message, error.code, config, error.request, response))
    }
  )
}

/** What a request that is not sent during an outage fails with. */
const notSent = (config: Config) =>
  new AxiosError('The firewall does not answer', AxiosError.ERR_NETWORK, config)

/**
 * Carries the requests of `http` through an outage of the firewall's API,
 * which shows as a request that fails on the way (see `transportFailure`):
 *
 * - A read that fails so is not passed on: it waits, and is sent again when
 *   the firewall answers. Its caller only sees it take longer.
 * - Any other request fails as before (it may have reached the firewall).
 * - During the outage new reads wait at once, and other new requests fail
 *   without being sent: one held back could otherwise apply long after the
 *   user gave up on it.
 * - The firewall is checked with the cheap `probe` at once, so that the app
 *   shell can show the outage without delay, then after 1s, 2s, 4s… (at most
 *   5s, ±20%). When it answers, what waits is sent.
 * - A request with `retry: false` is left alone (see `AxiosRequestConfig.retry`).
 *   With `retry: 'report'` or its own longer timeout it is too, but its failure
 *   begins an outage. That one is only suspected at first: the firewall
 *   may just be slow, and nobody sees why a request is held or refused. So other
 *   requests are sent as usual until the first check, or one of them, fails.
 *
 * A single failure that the first check clears goes unnoticed. Otherwise the
 * bus carries `api:unreachable`, `api:retrying` per check and `api:restored`,
 * for the app shell.
 *
 * Works as the client's adapter, where a request goes out: what waits is sent
 * again as it was, without running the interceptors (session, CSRF) twice.
 */
export function retryOutages(http: AxiosInstance, { probe }: { probe: string }) {
  const send = axios.getAdapter(http.defaults.adapter)

  const parked = new Map<string | symbol, Parked>()
  /**
   * `shown`: the cause last reported; null while no check has failed yet.
   * `suspected`: only requests that their callers handle have failed so far.
   */
  let outage: { shown: OutageCause | null; suspected: boolean } | null = null
  /** The request that began the outage: the probe goes out like it (base URL, instance). */
  let template: Config | null = null
  /** Outages that have ended. */
  let ended = 0
  let attempt = 0
  let checking = false
  let timer: ReturnType<typeof setTimeout> | undefined

  /** The caller handles a failure on the way itself (see `AxiosRequestConfig.retry`). */
  function selfHandled(config: Config) {
    if (config.retry === false || config.retry === 'report') return true
    // 0 is no timeout at all.
    const usual = http.defaults.timeout ?? 0
    const timeout = config.timeout ?? usual
    return timeout === 0 ? usual !== 0 : timeout > usual
  }
  const retryable = (config: Config) => config.retry ?? isRead(config.method)

  function park(config: Config, timedOut?: unknown): Promise<AxiosResponse> {
    return new Promise((resolve, reject) => {
      const key = keyOf(config)
      const entry = parked.get(key) ?? { config, waiters: [] }
      entry.waiters.push({ config, resolve, reject })
      entry.timedOut ??= timedOut
      parked.set(key, entry)
    })
  }

  function begin(config: Config, suspected = false) {
    template = config
    if (outage) {
      if (!suspected) outage.suspected = false
      return
    }
    outage = { shown: null, suspected }
    attempt = 0
    schedule()
  }

  function schedule() {
    clearTimeout(timer)
    const wait = attempt === 0 ? 0 : Math.min(MAX_DELAY, BASE_DELAY * 2 ** (attempt - 1))
    const delay = wait * (0.8 + Math.random() * 0.4)
    timer = setTimeout(() => void check(), delay)
    if (outage?.shown) bus.emit('api:retrying', { attempt, nextAt: Date.now() + delay })
  }

  /** Sends the probe like the request that began the outage: any answer, also an error, shows that the firewall is back. */
  async function check() {
    if (!outage || checking) return
    clearTimeout(timer)
    checking = true
    if (outage.shown) bus.emit('api:retrying', { attempt, nextAt: null })
    const headers = new AxiosHeaders(template?.headers)
    headers.delete('Content-Type')
    let cause: OutageCause | null = null
    try {
      await send({
        ...template,
        headers,
        method: 'get',
        url: probe,
        data: undefined,
        params: undefined,
        signal: undefined,
        timeout: http.defaults.timeout,
      })
    } catch (error) {
      cause = transportFailure(error)
    } finally {
      checking = false
    }
    if (!cause) return restore()
    attempt++
    outage.suspected = false
    if (outage.shown !== cause) {
      outage.shown = cause
      bus.emit('api:unreachable', { cause })
    }
    schedule()
  }

  function restore() {
    clearTimeout(timer)
    // The firewall answered the first check: a request that timed out was slow.
    const wasDown = outage?.shown != null
    outage = null
    ended++
    attempt = 0
    const waiting = [...parked.values()]
    parked.clear()
    for (const { config, waiters, timedOut } of waiting) {
      const answer = timedOut !== undefined && !wasDown ? Promise.reject(timedOut) : adapter(config)
      waiters.forEach((waiter) => settle(answer, waiter))
    }
    bus.emit('api:restored')
  }

  async function adapter(config: Config): Promise<AxiosResponse> {
    if (selfHandled(config)) {
      const endedBefore = ended
      try {
        return await send(config)
      } catch (error) {
        // Not one that was sent before the firewall came back: it tells of the
        // outage that is over.
        const current = ended === endedBefore
        if (config.retry !== false && current && transportFailure(error)) begin(config, true)
        throw error
      }
    }
    if (outage && !outage.suspected) {
      if (retryable(config)) return park(config)
      throw notSent(config)
    }
    try {
      return await send(config)
    } catch (error) {
      const cause = transportFailure(error)
      if (!cause) throw error
      begin(config)
      if (retryable(config)) return park(config, cause === 'timeout' ? error : undefined)
      throw error
    }
  }

  http.defaults.adapter = adapter

  /** Checks now, and starts the waits from the beginning again. */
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
