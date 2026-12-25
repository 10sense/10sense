import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { SystemStatusSchema } from '@shared/zod/core/system-status.dto'
import { SystemTimeSchema, type SystemTime } from '@shared/zod/diagnostics/system.dto'
import { getJson, type RequestOptions } from '@/lib/api'
import { isAborted, transportFailure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'

/** How often the firewall is asked while nothing is expected of it (ms). */
export const HEALTH_INTERVAL = 30_000
/** While a reboot is pending: the pause between polls and their timeout (ms), as upstream's reboot.volt. */
export const REBOOT_INTERVAL = 2500
/**
 * A firewall that accepted a reboot but was never seen going down is taken to
 * be back after this long (ms), as upstream.
 */
const BOOT_DELAY = 45_000
/** The banner subsystem shown while `/var/run/booting` is locked (upstream SystemBootingStatus). */
const BOOTING = 'systembooting'

interface PendingReboot {
  /** When `instance:reboot` came (epoch ms). */
  at: number
  /** The firewall was seen down or booting since. */
  seen: boolean
}

/**
 * Whether the firewall answers and has finished booting, in single-firewall
 * builds (useHealthcheck polls it from the app shell; multi-admin never
 * creates this store).
 *
 * After `instance:reboot` it sends `instance:up` once the firewall is back:
 * reachable, booted, and either seen going down or past `BOOT_DELAY` (it
 * keeps answering for a few seconds after it accepted the reboot).
 */
export const useHealthStore = defineStore('health', () => {
  /** Whether the last poll got an answer, of any status; null before the first poll. */
  const isReachable = ref<boolean | null>(null)
  /** The HTTP status of the last poll, error statuses included; null without an answer. */
  const lastHttpStatus = ref<number | null>(null)
  const lastSystemTime = shallowRef<SystemTime | null>(null)
  /** False while the firewall shows the booting banner; null when not known. */
  const isSystemBooted = ref<boolean | null>(null)

  const reboot = ref<PendingReboot | null>(null)
  const rebootPending = computed(() => reboot.value !== null)
  /** A poll under way: a second one waits for it instead of overlapping. */
  let running: Promise<void> | null = null
  /** Gives up the poll under way. */
  let cancel = new AbortController()

  bus.on('instance:reboot', () => {
    reboot.value = { at: Date.now(), seen: false }
    // One under way was sent as if nothing was expected: it would hold up the
    // polls that follow the reboot, and start an outage when it fails.
    cancel.abort()
    running = null
  })
  // The firewall answers again after an outage: not left for down until the next
  // poll. One under way may have been sent before that, and tell of the outage.
  bus.on('api:restored', () => void Promise.resolve(running).then(poll))

  /**
   * A poll is sent as it is, also during an outage: it does not wait through one.
   * A failed one has the firewall checked, so that the app shell shows an outage
   * on an idle page too, unless the firewall is about to reboot. It fails only
   * when that check does (see `retry: 'report'`). It has the client's own timeout
   * then, as the outage's probe has: with a shorter one, a slow firewall would
   * fail the poll and pass the probe, over and over.
   */
  const options = (signal: AbortSignal): RequestOptions =>
    rebootPending.value
      ? { timeout: REBOOT_INTERVAL, retry: false, signal }
      : { retry: 'report', signal }

  async function askTime(signal: AbortSignal) {
    try {
      const answer = await getJson(
        '/diagnostics/system/system_time',
        undefined,
        undefined,
        options(signal)
      )
      if (signal.aborted) return
      isReachable.value = true
      // getJson resolves for a 2xx only, and the firewall answers with a 200.
      lastHttpStatus.value = 200
      const time = SystemTimeSchema.safeParse(answer)
      if (time.success) lastSystemTime.value = time.data
    } catch (error) {
      // Given up, by a reboot or by the browser: it tells nothing.
      if (signal.aborted || isAborted(error)) return
      isReachable.value = transportFailure(error) === null
      lastHttpStatus.value = isAxiosError(error) ? (error.response?.status ?? null) : null
    }
  }

  async function askBooted(signal: AbortSignal) {
    try {
      const { subsystems } = SystemStatusSchema.parse(
        await getJson('/core/system/status', undefined, undefined, options(signal))
      )
      if (signal.aborted) return
      isSystemBooted.value = !(subsystems && BOOTING in subsystems)
    } catch {
      if (signal.aborted) return
      isSystemBooted.value = null
    }
  }

  async function check(signal: AbortSignal) {
    const wasReachable = isReachable.value
    await askTime(signal)
    if (signal.aborted) return
    if (!isReachable.value) {
      if (reboot.value) reboot.value.seen = true
      return
    }
    // Once it answers again, and while it boots. While a reboot is pending also
    // when not known: in plugin mode the session is likely gone after it, so
    // the status is unreadable until the user has logged in again.
    if (
      wasReachable !== true ||
      isSystemBooted.value === false ||
      (reboot.value && isSystemBooted.value === null)
    ) {
      await askBooted(signal)
      if (signal.aborted) return
    }
    if (!reboot.value) return
    if (isSystemBooted.value === false) reboot.value.seen = true
    if (isSystemBooted.value !== true) return
    if (!reboot.value.seen && Date.now() - reboot.value.at < BOOT_DELAY) return
    reboot.value = null
    bus.emit('instance:up')
    // The status banner drops "System booting".
    bus.emit('system:changed')
  }

  /** Asks the firewall once whether it answers (and, when it matters, whether it has booted). */
  function poll(): Promise<void> {
    if (running) return running
    cancel = new AbortController()
    const mine = check(cancel.signal).finally(() => {
      if (running === mine) running = null
    })
    running = mine
    return mine
  }

  return { isReachable, lastHttpStatus, lastSystemTime, isSystemBooted, rebootPending, poll }
})
