import {
  AxiosError,
  CanceledError,
  isAxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { isAborted, isGatewayStatus, transportFailure } from './apiErrors'
import { bus, type OutageCause } from './bus'

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * What happens to a POST that fails on the way to the firewall:
     * - by default it fails: it may still have reached the firewall, and sending
     *   it again could apply it twice. During an outage it is not sent;
     * - true: it waits through the outage and is sent again, as every read does.
     *   For a POST that only reads or checks;
     * - false: it is always sent, and its failure starts no outage. For a caller
     *   that handles no answer itself.
     *
     * Reads (GET, HEAD, OPTIONS) ignore it: they always wait.
     */
    retry?: boolean
    /** Set here: how many outages had ended when the request was sent. */
    outagesBefore?: number
    /** Set here: sent again after a failure although the firewall was up. */
    resent?: boolean
    /** Set here: it has timed out before, without an answer. */
    timedOut?: boolean
    /** Set here: when bytes of the answer last came in (epoch ms). */
    receivedAt?: number
    /** Set here: it timed out while its answer was coming in (see `handleOutages`). */
    tooSlow?: boolean
  }
}

/** The wait after the first failed check (ms). It doubles with each further one, up to `MAX_DELAY`. */
const BASE_DELAY = 1000
const MAX_DELAY = 5000
/** An answer of which nothing came for this long (ms) is no longer coming in. */
const STALLED = 5000

type Config = InternalAxiosRequestConfig

interface Outage {
  /** The cause last reported; null while no check has failed yet. */
  shown: OutageCause | null
  /**
   * A request from before the last outage ended has failed: `api:restored` comes
   * once more when the check clears.
   */
  late: boolean
  /** A request that timed out has had the firewall checked. */
  slow: boolean
  /** The timeout of the first check (ms); undefined for the probe's own. */
  within?: number
  /** Settles at its end: whether a check had failed. */
  over: Promise<boolean>
  end(wasDown: boolean): void
}

function newOutage(within?: number): Outage {
  let end!: Outage['end']
  const over = new Promise<boolean>((resolve) => (end = resolve))
  return { shown: null, late: false, slow: false, within, over, end }
}

/** A request that changes nothing on the firewall. */
export const isRead = (method?: string) => ['get', 'head', 'options'].includes(method ?? 'get')

/**
 * `request`, but failing as soon as the firewall is found not to answer. The
 * read itself waits on, and its late answer is dropped. For a caller that must
 * not wait through an outage, as where no overlay can show it, or where what
 * follows the read would come too late.
 */
export function failInOutage<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    // Comes after every check that failed, so also when an outage is on already.
    // Without `nextAt` a check begins: the firewall may answer it.
    const down = ({ nextAt }: { nextAt: number | null }) => {
      if (nextAt === null) return
      bus.off('api:retrying', down)
      reject(new AxiosError('The firewall does not answer', AxiosError.ERR_NETWORK))
    }
    bus.on('api:retrying', down)
    void request.then(resolve, reject).finally(() => bus.off('api:retrying', down))
  })
}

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
 * - A timeout is a failure like the others, whatever the request's own timeout.
 *   But a read is sent again after one only once, also when an outage followed:
 *   a read that is itself what the connection cannot carry would otherwise go
 *   out again at the end of every outage, and bring on the next.
 *   But the check it causes takes no longer than the request was given: a caller
 *   that expects an answer sooner hears as soon that the firewall is away. The
 *   checks after that one have the probe's own timeout again.
 * - A timeout while the answer was coming in is no such failure: the firewall
 *   answered, and the connection is too slow for this answer. The request fails
 *   for its caller, whatever it is; the firewall is not checked, and a read is not
 *   sent again (see `cause` in ./apiErrors). An answer that broke off long before
 *   the time was up has the firewall checked, which may have gone: the request
 *   waits through an outage, but is not sent again to a firewall that answers.
 * - Any other request fails as before (it may have reached the firewall).
 * - During the outage new reads wait at once, and other new requests fail
 *   without being sent: one held back could otherwise apply long after the
 *   user gave up on it.
 * - A read whose `signal` aborts stops waiting.
 * - A caller that must not wait hears of the outage on the bus (`failInOutage`).
 * - The checks go on after 1s, 2s, 4s… (at most 5s, ±20%). Any answer, also an
 *   error, ends the outage: the probe's, or that of any request of `http` (one
 *   under way since before it, or one that is always sent). The first bytes of
 *   an answer do so already, unless a proxy answers for the firewall.
 * - A POST can ask for the treatment of a read, or for none at all (see
 *   `AxiosRequestConfig.retry`).
 *
 * A failure that the first check clears goes unnoticed: no event tells of it,
 * but for `api:slow` after a timeout on a firewall that answers, which only the
 * connection's state shows.
 * Otherwise the bus carries `api:unreachable`, `api:retrying` per check and
 * `api:restored`. They are for the app shell: the overlay, the connection's state
 * and the health check. No page loads again on them; the reads that waited are
 * sent again here. One exception: after a request that was under way when an
 * outage ended and fails after it, `api:restored` comes once more when the check
 * clears.
 *
 * Call it after the last interceptor is added to `http`. Response interceptors
 * run in the order they were added: a read sent again passes all of them then,
 * and must not pass any of them a second time. Request interceptors run in
 * reverse: what is refused here has not passed the others.
 *
 * `probe` gets the config of a request that failed, a timeout (ms) when it
 * must be shorter than the probe's own, which is that of `http`, and a signal
 * that gives the check up, or what is left of its answer once the status is in
 * (the probe need not read on). It must not go through `http`, whose interceptors
 * could announce a lost session. `sameFirewall` tells whether two requests went
 * to the same firewall, where there is more than one: the answer of another
 * firewall says nothing of the one that is checked.
 */
export function handleOutages(
  http: AxiosInstance,
  {
    probe,
    sameFirewall = () => true,
  }: {
    probe: (failed: Config, timeout: number | undefined, signal: AbortSignal) => Promise<unknown>
    sameFirewall?: (a: Config, b: Config) => boolean
  }
) {
  let outage: Outage | null = null
  /** The last request that failed on the way. */
  let failed: Config | null = null
  /** Outages that have ended; not what the first check cleared. */
  let ended = 0
  let attempt = 0
  let checking = false
  /** Gives up the check under way. */
  let giveUp = new AbortController()
  /** The page is being left: the browser gives up its requests, which tells nothing. */
  let leaving = false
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

  /** Waits through an outage and is sent again. */
  const waits = ({ method, retry }: Config) => isRead(method) || retry === true
  /** Always sent, and its failure is its caller's alone. */
  const leftAlone = ({ method, retry }: Config) => !isRead(method) && retry === false

  /** Has the firewall checked, unless it is being checked already. */
  function begin(config: Config, cause: OutageCause): Outage {
    failed = config
    if (!outage) {
      const { timeout = 0 } = config
      const sooner = cause === 'timeout' && timeout < (http.defaults.timeout ?? 0)
      outage = newOutage(sooner ? timeout : undefined)
      attempt = 0
      schedule()
    }
    if (cause === 'timeout' && patient(config)) outage.slow = true
    return outage
  }

  /**
   * It had the time that any request gets: its timeout may be the connection's.
   * One that a caller cut short (the poll after a reboot) says nothing of that.
   */
  const patient = ({ timeout = 0 }: Config) =>
    timeout === 0 || timeout >= (http.defaults.timeout ?? 0)

  function schedule() {
    clearTimeout(timer)
    const wait = attempt === 0 ? 0 : Math.min(MAX_DELAY, BASE_DELAY * 2 ** (attempt - 1))
    const delay = wait * (0.8 + Math.random() * 0.4)
    timer = setTimeout(() => void check(), delay)
    if (outage?.shown) bus.emit('api:retrying', { attempt, nextAt: Date.now() + delay })
  }

  async function check() {
    if (!outage || !failed || checking) return
    const current = outage
    clearTimeout(timer)
    checking = true
    if (current.shown) bus.emit('api:retrying', { attempt, nextAt: null })
    const { within } = current
    current.within = undefined
    let cause: OutageCause | null = null
    let aborted = false
    giveUp = new AbortController()
    try {
      await probe(failed, within, giveUp.signal)
    } catch (error) {
      cause = transportFailure(error)
      // A fetch that the browser gives up fails like one that got no answer.
      aborted = isAborted(error) || leaving
    } finally {
      checking = false
      // Only the status was asked for: what is left of the answer is given up.
      giveUp.abort()
    }
    // Another request was answered meanwhile (see `answered`), so this check is
    // of an outage that is over. One that began since could not check until now.
    if (outage !== current) {
      if (outage) schedule()
      return
    }
    // The browser gave up the check (the page is being left): it tells nothing.
    if (aborted) return schedule()
    if (!cause) return restore(current)
    attempt++
    if (current.shown !== cause) {
      current.shown = cause
      bus.emit('api:unreachable', { cause })
    }
    schedule()
  }

  function restore({ shown, late, slow, end }: Outage) {
    clearTimeout(timer)
    // A check under way is of this outage: the next one must not wait for it.
    giveUp.abort()
    outage = null
    failed = null
    attempt = 0
    if (shown) ended++
    end(shown !== null)
    // Not when the firewall was up all along: nothing told the app shell of an
    // outage. After a late failure it comes once more.
    if (shown || late) bus.emit('api:restored')
    // It answers, and a request timed out all the same.
    if (!shown && slow) bus.emit('api:slow')
  }

  /**
   * The firewall answered a request of `http`: it is not away, whatever the
   * check under way will find.
   */
  function answered(config: Config) {
    if (outage && failed && sameFirewall(config, failed)) restore(outage)
  }

  /** Waits for the end of an outage, unless the request is cancelled. */
  function waitFor({ over }: Outage, config: Config): Promise<boolean> {
    const { signal } = config
    return new Promise((resolve, reject) => {
      const cancel = () => reject(new CanceledError(undefined, config))
      if (signal?.aborted) return cancel()
      signal?.addEventListener?.('abort', cancel)
      void over.then((answer) => {
        signal?.removeEventListener?.('abort', cancel)
        resolve(answer)
      })
    })
  }

  /** Holds or refuses what would be sent during an outage. */
  async function gate(config: Config): Promise<Config> {
    // Another outage may have begun when a wait ends.
    while (outage?.shown && !leftAlone(config)) {
      if (!waits(config)) {
        passOn(new AxiosError('The firewall does not answer', AxiosError.ERR_NETWORK, config))
      }
      await waitFor(outage, config)
    }
    config.outagesBefore = ended
    return listen(config)
  }

  /** Follows the answer as it comes in: its first bytes say that the firewall answers. */
  function listen(config: Config): Config {
    const caller = config.onDownloadProgress
    config.receivedAt = undefined
    config.onDownloadProgress = (event) => {
      // Not what a proxy says for a firewall that it does not reach.
      const { status } = (event.event?.target ?? {}) as { status?: number }
      if (event.loaded > 0 && !isGatewayStatus(status)) {
        config.receivedAt = Date.now()
        answered(config)
      }
      caller?.(event)
    }
    return config
  }

  /** Its answer was coming in until now. */
  const comingIn = ({ receivedAt }: Config) =>
    receivedAt !== undefined && Date.now() - receivedAt < STALLED

  /** Has the firewall checked when a request failed on the way, and sends it again if it may be. */
  async function onFailure(error: unknown): Promise<AxiosResponse> {
    if (!isAxiosError(error) || !error.config || passedOn.has(error)) throw error
    const { config } = error
    const cause = transportFailure(error)
    // An error of the firewall's is an answer too.
    if (!cause && error.response) answered(config)
    const timedOut = cause === 'timeout'
    // The answer was coming in: the connection is too slow for it, and sending
    // the request again would only load it more.
    if (timedOut && comingIn(config)) {
      // No check will say so.
      if (patient(config)) bus.emit('api:slow')
      return passOn(tooSlow(error))
    }
    if (!cause || leftAlone(config)) return passOn(error)
    const current = begin(config, cause)
    if (config.outagesBefore !== ended) current.late = true
    if (!waits(config)) return passOn(error)
    // Its second timeout: the firewall is checked, but the read does not wait.
    if (timedOut && config.timedOut) return passOn(error)
    const wasDown = await waitFor(current, config)
    // The firewall was up both times, so the request itself is what fails.
    if (!wasDown && config.resent) return passOn(error)
    // Part of the answer had come, then nothing, and the firewall is up: too
    // slow as well, if in fits and starts.
    if (!wasDown && timedOut && config.receivedAt !== undefined) return passOn(tooSlow(error))
    return http.request({ ...config, resent: !wasDown, timedOut: timedOut || config.timedOut })
  }

  /** Marks a timeout as the connection's: see `cause` in ./apiErrors. */
  function tooSlow(error: AxiosError): AxiosError {
    if (error.config) error.config.tooSlow = true
    return error
  }

  http.interceptors.request.use(gate)
  http.interceptors.response.use((response) => {
    answered(response.config)
    return response
  }, onFailure)

  /** Checks now, and starts the waits from the beginning again. */
  function retryNow() {
    if (!outage || checking) return
    attempt = 0
    void check()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => (leaving = true))
    // Back from the browser's page cache.
    window.addEventListener('pageshow', () => (leaving = false))
    window.addEventListener('online', retryNow)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') retryNow()
    })
  }

  return { retryNow }
}
