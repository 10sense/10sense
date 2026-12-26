import {
  AxiosError,
  CanceledError,
  isAxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { isAborted, transportFailure } from './apiErrors'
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
  }
}

/** The wait after the first failed check (ms). It doubles with each further one, up to `MAX_DELAY`. */
const BASE_DELAY = 1000
const MAX_DELAY = 5000

type Config = InternalAxiosRequestConfig

interface Outage {
  /** The cause last reported; null while no check has failed yet. */
  shown: OutageCause | null
  /**
   * A request from before the last outage ended has failed: `api:restored` comes
   * once more when the check clears.
   */
  late: boolean
  /** The timeout of the first check (ms); undefined for the probe's own. */
  within?: number
  /** Settles at its end: whether a check had failed. */
  over: Promise<boolean>
  end(wasDown: boolean): void
}

function newOutage(within?: number): Outage {
  let end!: Outage['end']
  const over = new Promise<boolean>((resolve) => (end = resolve))
  return { shown: null, late: false, within, over, end }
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
 *   But the check it causes takes no longer than the request was given: a caller
 *   that expects an answer sooner hears as soon that the firewall is away. The
 *   checks after that one have the probe's own timeout again.
 * - Any other request fails as before (it may have reached the firewall).
 * - During the outage new reads wait at once, and other new requests fail
 *   without being sent: one held back could otherwise apply long after the
 *   user gave up on it.
 * - A read whose `signal` aborts stops waiting.
 * - A caller that must not wait hears of the outage on the bus (`failInOutage`).
 * - The checks go on after 1s, 2s, 4s… (at most 5s, ±20%). Any answer, also an
 *   error, ends the outage: the probe's, or that of any request of `http` (one
 *   under way since before it, or one that is always sent).
 * - A POST can ask for the treatment of a read, or for none at all (see
 *   `AxiosRequestConfig.retry`).
 *
 * A failure that the first check clears goes unnoticed: no event tells of it.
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
 * `probe` gets the config of a request that failed, and a timeout (ms) when it
 * must be shorter than the probe's own, which is that of `http`. It must not go
 * through `http`, whose interceptors could announce a lost session.
 */
export function handleOutages(
  http: AxiosInstance,
  { probe }: { probe: (failed: Config, timeout?: number) => Promise<unknown> }
) {
  let outage: Outage | null = null
  /** The last request that failed on the way. */
  let failed: Config | null = null
  /** Outages that have ended; not what the first check cleared. */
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

  /** Waits through an outage and is sent again. */
  const waits = ({ method, retry }: Config) => isRead(method) || retry === true
  /** Always sent, and its failure is its caller's alone. */
  const leftAlone = ({ method, retry }: Config) => !isRead(method) && retry === false

  /** Has the firewall checked, unless it is being checked already. */
  function begin(config: Config, cause: OutageCause): Outage {
    failed = config
    if (outage) return outage
    const { timeout = 0 } = config
    const sooner = cause === 'timeout' && timeout < (http.defaults.timeout ?? 0)
    outage = newOutage(sooner ? timeout : undefined)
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
    const current = outage
    clearTimeout(timer)
    checking = true
    if (current.shown) bus.emit('api:retrying', { attempt, nextAt: null })
    const { within } = current
    current.within = undefined
    let cause: OutageCause | null = null
    let aborted = false
    try {
      await probe(failed, within)
    } catch (error) {
      cause = transportFailure(error)
      aborted = isAborted(error)
    } finally {
      checking = false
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

  function restore({ shown, late, end }: Outage) {
    clearTimeout(timer)
    outage = null
    failed = null
    attempt = 0
    if (shown) ended++
    end(shown !== null)
    // Not when the firewall was up all along: nothing told the app shell of an
    // outage. After a late failure it comes once more.
    if (shown || late) bus.emit('api:restored')
  }

  /**
   * The firewall answered a request of `http`: it is not away, whatever the
   * check under way will find.
   */
  function answered() {
    if (outage) restore(outage)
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
    return config
  }

  /** Has the firewall checked when a request failed on the way, and sends it again if it may be. */
  async function onFailure(error: unknown): Promise<AxiosResponse> {
    if (!isAxiosError(error) || !error.config || passedOn.has(error)) throw error
    const { config } = error
    const cause = transportFailure(error)
    // An error of the firewall's is an answer too.
    if (!cause && error.response) answered()
    if (!cause || leftAlone(config)) return passOn(error)
    const current = begin(config, cause)
    if (config.outagesBefore !== ended) current.late = true
    if (!waits(config)) return passOn(error)
    const wasDown = await waitFor(current, config)
    // The firewall was up both times, so the request itself is what fails.
    if (!wasDown && config.resent) return passOn(error)
    return http.request({ ...config, resent: !wasDown })
  }

  http.interceptors.request.use(gate)
  http.interceptors.response.use((response) => {
    answered()
    return response
  }, onFailure)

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
