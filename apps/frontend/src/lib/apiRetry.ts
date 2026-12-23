import {
  AxiosError,
  CanceledError,
  isAxiosError,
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
    /** Set here: how many outages had ended when the request was sent. */
    outagesBefore?: number
    /** Set here: sent again after a failure although the firewall was up. */
    resent?: boolean
  }
}

/** The wait after the first failed check (ms). It doubles with each further one, up to `MAX_DELAY`. */
const BASE_DELAY = 1000
const MAX_DELAY = 5000

type Config = InternalAxiosRequestConfig

interface Outage {
  /** The cause last reported; null while no check has failed yet. */
  shown: OutageCause | null
  /** Only requests that their callers handle have failed so far. */
  suspected: boolean
  /** A caller got a failure because of it, and may want to know when it is over. */
  told: boolean
  /** Settles at its end: whether a check had failed. */
  over: Promise<boolean>
  end(wasDown: boolean): void
}

function newOutage(suspected: boolean): Outage {
  let end!: Outage['end']
  const over = new Promise<boolean>((resolve) => (end = resolve))
  return { shown: null, suspected, told: false, over, end }
}

/** A request that changes nothing on the firewall. */
export const isRead = (method?: string) => ['get', 'head', 'options'].includes(method ?? 'get')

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
 * - A read whose `signal` aborts stops waiting.
 * - The firewall is checked with the cheap `probe` at once, so that the app
 *   shell can show the outage without delay, then after 1s, 2s, 4s… (at most
 *   5s, ±20%). Any answer, also an error, ends the outage.
 * - When the first check succeeds, the firewall was up, and the read itself may
 *   be what fails: one that timed out fails with that (it would time out again),
 *   any other is sent again once.
 * - A request with `retry: false` is left alone (see `AxiosRequestConfig.retry`).
 *   With `retry: 'report'` or its own longer timeout it is too, but its failure
 *   begins an outage. That one is only suspected at first: the firewall
 *   may just be slow, and nobody sees why a request is held or refused. So other
 *   requests are sent as usual until the first check, or one of them, fails.
 *
 * A single failure that the first check clears goes unnoticed. Otherwise the
 * bus carries `api:unreachable`, `api:retrying` per check and `api:restored`,
 * for the app shell. `api:restored` also comes without the others, when a caller
 * other than such a read was given the failure.
 *
 * Call it after the last interceptor is added to `http`. Response interceptors
 * run in the order they were added: a read sent again passes all of them then,
 * and must not pass any of them a second time. Request interceptors run in
 * reverse: what is refused here has not passed the others.
 *
 * `probe` gets the config of a request that failed, and must not go through
 * `http`, whose interceptors could announce a lost session.
 */
export function retryOutages(
  http: AxiosInstance,
  { probe }: { probe: (failed: Config) => Promise<unknown> }
) {
  let outage: Outage | null = null
  /** The last request that failed on the way. */
  let failed: Config | null = null
  /** Outages that have ended. */
  let ended = 0
  let attempt = 0
  let checking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /**
   * Errors already dealt with here. One can come by again: an interceptor of
   * another request that waited for this one (the session's) fails with it.
   */
  const passedOn = new WeakSet<Error>()

  function passOn(error: AxiosError): never {
    passedOn.add(error)
    throw error
  }

  /** The caller handles a failure on the way itself (see `AxiosRequestConfig.retry`). */
  function selfHandled(config: Config) {
    if (config.retry === false || config.retry === 'report') return true
    // 0 is no timeout at all.
    const usual = http.defaults.timeout ?? 0
    const timeout = config.timeout ?? usual
    return timeout === 0 ? usual !== 0 : timeout > usual
  }
  const retryable = (config: Config) => config.retry ?? isRead(config.method)

  function begin(config: Config, suspected = false): Outage {
    failed = config
    if (outage) {
      if (!suspected) outage.suspected = false
      return outage
    }
    outage = newOutage(suspected)
    attempt = 0
    schedule()
    return outage
  }

  function schedule() {
    clearTimeout(timer)
    const wait = attempt === 0 ? 0 : Math.min(MAX_DELAY, BASE_DELAY * 2 ** (attempt - 1))
    const delay = wait * (0.8 + Math.random() * 0.4)
    timer = setTimeout(() => void check(), delay)
    if (outage?.shown) bus.emit('api:retrying', { attempt, nextAt: Date.now() + delay })
  }

  async function check() {
    if (!outage || !failed || checking) return
    clearTimeout(timer)
    checking = true
    if (outage.shown) bus.emit('api:retrying', { attempt, nextAt: null })
    let cause: OutageCause | null = null
    try {
      await probe(failed)
    } catch (error) {
      cause = transportFailure(error)
    } finally {
      checking = false
    }
    if (!cause) return restore(outage)
    attempt++
    outage.suspected = false
    if (outage.shown !== cause) {
      outage.shown = cause
      bus.emit('api:unreachable', { cause })
    }
    schedule()
  }

  function restore({ shown, told, end }: Outage) {
    clearTimeout(timer)
    outage = null
    failed = null
    ended++
    attempt = 0
    end(shown !== null)
    // Not for a read that nobody knows has failed: a page with a failed load
    // loads again on this, and would do so forever if that read keeps failing.
    if (shown || told) bus.emit('api:restored')
  }

  /** Waits for the end of the outage, unless the request is cancelled. */
  function waitFor({ over }: Outage, config: Config): Promise<boolean> {
    const { signal } = config
    return new Promise((resolve, reject) => {
      const cancel = () => reject(new CanceledError(undefined, config))
      if (signal?.aborted) return cancel()
      signal?.addEventListener?.('abort', cancel)
      void over.then((wasDown) => {
        signal?.removeEventListener?.('abort', cancel)
        resolve(wasDown)
      })
    })
  }

  /** Holds or refuses what would be sent during an outage. */
  async function gate(config: Config): Promise<Config> {
    // Another outage may have begun when a wait ends.
    while (outage && !outage.suspected && !selfHandled(config)) {
      if (!retryable(config)) {
        outage.told = true
        passOn(new AxiosError('The firewall does not answer', AxiosError.ERR_NETWORK, config))
      }
      await waitFor(outage, config)
    }
    config.outagesBefore = ended
    return config
  }

  /** Begins an outage when a request failed on the way, and sends a read again at its end. */
  async function onFailure(error: unknown): Promise<AxiosResponse> {
    if (!isAxiosError(error) || !error.config || passedOn.has(error)) throw error
    const { config } = error
    const cause = transportFailure(error)
    if (!cause || config.retry === false) return passOn(error)
    if (selfHandled(config)) {
      // Not one that was sent before the firewall came back: it tells of the
      // outage that is over.
      if (config.outagesBefore === ended) begin(config, true).told = true
      else if (outage) outage.told = true
      else bus.emit('api:restored')
      return passOn(error)
    }
    const current = begin(config)
    if (!retryable(config)) {
      current.told = true
      return passOn(error)
    }
    const wasDown = await waitFor(current, config)
    if (!wasDown && (cause === 'timeout' || config.resent)) return passOn(error)
    return http.request({ ...config, resent: !wasDown })
  }

  http.interceptors.request.use(gate)
  http.interceptors.response.use(undefined, onFailure)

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
