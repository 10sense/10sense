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
     * - 'report': for the health check, which must hear of an outage. It is
     *   always sent, and its failure has the firewall checked: passed on when
     *   that check fails too, else the request is sent again once.
     *
     * By default reads wait and other requests fail (a POST that got no answer
     * may still have reached the firewall: sending it again could apply it
     * twice). A request with its own longer timeout is a slow action, whose
     * caller handles no answer itself: it is always sent and its failure passed
     * on, and the firewall is checked.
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
  /** Settles with the first check: whether it failed. */
  checked: Promise<boolean>
  check(failed: boolean): void
  /** Settles at its end: whether a check had failed. */
  over: Promise<boolean>
  end(wasDown: boolean): void
}

function newOutage(): Outage {
  let check!: Outage['check']
  let end!: Outage['end']
  const checked = new Promise<boolean>((resolve) => (check = resolve))
  const over = new Promise<boolean>((resolve) => (end = resolve))
  return { shown: null, checked, check, over, end }
}

/** A request that changes nothing on the firewall. */
export const isRead = (method?: string) => ['get', 'head', 'options'].includes(method ?? 'get')

/**
 * Carries the requests of `http` through an outage of the firewall's API,
 * which shows as a request that fails on the way (see `transportFailure`).
 *
 * Such a failure has the firewall checked at once with the cheap `probe`. The
 * outage is on only when that check fails too: the failure may be the
 * request's own (a slow or broken endpoint), and nobody would see why other
 * requests are held or refused. Until then they are sent as usual.
 *
 * - A read that fails so is not passed on: it waits for the check, and through
 *   the outage if there is one, and is sent again. Its caller only sees it take
 *   longer. When the firewall was up all along it is sent again once only: the
 *   read itself may be what fails.
 * - Any other request fails as before (it may have reached the firewall).
 * - During the outage new reads wait at once, and other new requests fail
 *   without being sent: one held back could otherwise apply long after the
 *   user gave up on it.
 * - A read whose `signal` aborts stops waiting.
 * - The checks go on after 1s, 2s, 4s… (at most 5s, ±20%). Any answer, also an
 *   error, ends the outage.
 * - A request that was under way when the outage ended and fails after it tells
 *   of that outage, and has nothing checked: a read is sent again once, the
 *   failure of any other is followed by another `api:restored`, for a caller
 *   that got its failure too late for the first.
 * - A request with `retry: false` is left alone (see `AxiosRequestConfig.retry`).
 *   One with its own longer timeout is always sent and its failure passed on,
 *   but that failure has the firewall checked too. So with `retry: 'report'`,
 *   whose failure waits for that check: it is passed on when the firewall is
 *   down, else the request is sent again once, as a read.
 *
 * A failure that the first check clears goes unnoticed: no event tells of it, so
 * a page whose load keeps failing on a firewall that answers does not load again
 * forever. Otherwise the bus carries `api:unreachable`, `api:retrying` per check
 * and `api:restored`, for the app shell.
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
  /** Outages that have ended; not what the first check cleared. */
  let ended = 0
  let attempt = 0
  let checking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /** An `api:restored` for a failure that came after the outage is on its way. */
  let announcing = false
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

  /** Has the firewall checked, unless it is being checked already. */
  function begin(config: Config): Outage {
    failed = config
    if (outage) return outage
    outage = newOutage()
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
    if (outage.shown !== cause) {
      outage.shown = cause
      bus.emit('api:unreachable', { cause })
    }
    outage.check(true)
    schedule()
  }

  function restore({ shown, check, end }: Outage) {
    clearTimeout(timer)
    outage = null
    failed = null
    attempt = 0
    if (shown) ended++
    check(false)
    end(shown !== null)
    // Not when the firewall was up all along: a page with a failed load loads
    // again on this, and would do so forever if that load keeps failing.
    if (shown) bus.emit('api:restored')
  }

  /**
   * Says once more that the firewall is back, after the failure at hand has
   * reached its caller: a page takes the event for a reason to load again only
   * once its load has failed.
   */
  function announceLater() {
    if (announcing) return
    announcing = true
    setTimeout(() => {
      announcing = false
      // Not into another outage: the app shell would take it for over.
      if (!outage?.shown) bus.emit('api:restored')
    })
  }

  /** Waits for a check or the end of an outage, unless the request is cancelled. */
  function waitFor(settled: Promise<boolean>, config: Config): Promise<boolean> {
    const { signal } = config
    return new Promise((resolve, reject) => {
      const cancel = () => reject(new CanceledError(undefined, config))
      if (signal?.aborted) return cancel()
      signal?.addEventListener?.('abort', cancel)
      void settled.then((answer) => {
        signal?.removeEventListener?.('abort', cancel)
        resolve(answer)
      })
    })
  }

  /** Holds or refuses what would be sent during an outage. */
  async function gate(config: Config): Promise<Config> {
    // Another outage may have begun when a wait ends.
    while (outage?.shown && !selfHandled(config)) {
      if (!retryable(config)) {
        passOn(new AxiosError('The firewall does not answer', AxiosError.ERR_NETWORK, config))
      }
      await waitFor(outage.over, config)
    }
    config.outagesBefore = ended
    return config
  }

  /** Has the firewall checked when a request failed on the way, and sends a read again after that. */
  async function onFailure(error: unknown): Promise<AxiosResponse> {
    if (!isAxiosError(error) || !error.config || passedOn.has(error)) throw error
    const { config } = error
    if (!transportFailure(error) || config.retry === false) return passOn(error)
    const reports = config.retry === 'report'
    const waits = !selfHandled(config) && retryable(config)
    // Under way when the firewall came back: it tells of the outage that is over.
    if (config.outagesBefore !== ended && !outage) {
      if (waits || reports) return http.request({ ...config, resent: true })
      announceLater()
      return passOn(error)
    }
    const current = begin(config)
    if (!waits && !reports) return passOn(error)
    const wasDown = await waitFor(reports ? current.checked : current.over, config)
    // The firewall was up: not a second time. It was down: that is what a request that reports tells.
    if (wasDown ? reports : config.resent) return passOn(error)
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
