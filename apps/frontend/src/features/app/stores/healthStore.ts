import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { SystemStatusSchema } from '@shared/zod/core/system-status.dto'
import { SystemTimeSchema, type SystemTime } from '@shared/zod/diagnostics/system.dto'
import { getJson, type ReadOptions } from '@/lib/api'
import { firewallAnswers, isAborted, transportFailure } from '@/lib/apiErrors'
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
  /** Whether the firewall answers, with any status; null before the first poll. */
  const isReachable = ref<boolean | null>(null)
  /** The HTTP status of the last poll, error statuses included; null without an answer. */
  const lastHttpStatus = ref<number | null>(null)
  const lastSystemTime = shallowRef<SystemTime | null>(null)
  /** When the last poll that the firewall answered, with any status, was sent (epoch ms). */
  const lastAnsweredSentAt = ref<number | null>(null)
  /** False while the firewall shows the booting banner; null when not known. */
  const isSystemBooted = ref<boolean | null>(null)

  const reboot = ref<PendingReboot | null>(null)
  const rebootPending = computed(() => reboot.value !== null)
  /** A poll under way: a second one waits for it instead of overlapping. */
  let running: Promise<void> | null = null
  /** It was away since `isSystemBooted` was last asked. */
  let wasAway = true
  /** Gives up the poll under way. */
  let cancel = new AbortController()
  /** An outage is on. */
  let inOutage = false

  bus.on('instance:reboot', () => {
    reboot.value = { at: Date.now(), seen: false }
    // One under way was sent as if nothing was expected: with its long timeout it
    // would hold up the polls that follow the reboot.
    cancel.abort()
    running = null
  })
  // A poll waits through an outage, as every read does: that the firewall is away
  // is the outage's to say.
  bus.on('api:unreachable', () => {
    inOutage = true
    isReachable.value = false
    lastHttpStatus.value = null
    wentAway()
  })
  // It answers again: not left for down until the next poll.
  bus.on('api:restored', () => {
    inOutage = false
    isReachable.value = true
    void Promise.resolve(running).then(poll)
  })

  function wentAway() {
    wasAway = true
    if (reboot.value) reboot.value.seen = true
  }

  /**
   * A failed poll has the firewall checked, so that the app shell shows an outage
   * on an idle page too. While a reboot is pending it times out sooner, and so
   * does the check that follows (see lib/apiOutage): a firewall that goes down
   * silently is noticed within two of these timeouts.
   */
  const options = (signal: AbortSignal): ReadOptions =>
    rebootPending.value ? { timeout: REBOOT_INTERVAL, signal } : { signal }

  async function askTime(signal: AbortSignal) {
    const sentAt = Date.now()
    try {
      const answer = await getJson(
        '/diagnostics/system/system_time',
        undefined,
        undefined,
        options(signal)
      )
      if (signal.aborted) return
      isReachable.value = true
      lastAnsweredSentAt.value = sentAt
      // getJson resolves for a 2xx only, and the firewall answers with a 200.
      lastHttpStatus.value = 200
      const time = SystemTimeSchema.safeParse(answer)
      if (time.success) lastSystemTime.value = time.data
    } catch (error) {
      // Given up, by a reboot or by the browser: it tells nothing.
      if (signal.aborted || isAborted(error)) return
      lastHttpStatus.value = isAxiosError(error) ? (error.response?.status ?? null) : null
      if (transportFailure(error) === null) lastAnsweredSentAt.value = sentAt
      // A poll that alone got no answer does not make the firewall away: on a
      // slow connection it would show as down although it answers. But after a
      // reboot was accepted, no answer is the firewall going down.
      const answers = reboot.value ? transportFailure(error) === null : firewallAnswers(error)
      // Nor does it say that the firewall is back while an outage is on.
      if (answers === null || (answers && inOutage)) return
      isReachable.value = answers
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
    await askTime(signal)
    if (signal.aborted) return
    if (!isReachable.value) return wentAway()
    // Once it answers again, and while it boots. While a reboot is pending also
    // when not known: in plugin mode the session is likely gone after it, so
    // the status is unreadable until the user has logged in again.
    if (
      wasAway ||
      isSystemBooted.value === false ||
      (reboot.value && isSystemBooted.value === null)
    ) {
      wasAway = false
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

  return {
    isReachable,
    lastHttpStatus,
    lastSystemTime,
    lastAnsweredSentAt,
    isSystemBooted,
    rebootPending,
    poll,
  }
})
