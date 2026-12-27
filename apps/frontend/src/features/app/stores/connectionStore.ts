import { computed, ref, shallowReactive, watch } from 'vue'
import { defineStore } from 'pinia'
import { recheck } from '@/lib/api'
import { bus, type OutageCause } from '@/lib/bus'
import { multiMode } from '@/lib/mode'
import { useHealthStore } from './healthStore'

export type ConnectionState = 'unknown' | 'online' | 'slow' | 'offline'

/** The firewall's API stopped answering; reads wait for it (see lib/apiOutage). */
export interface Outage {
  cause: OutageCause
  /** Failed checks so far. */
  attempt: number
  /** When the next check runs (epoch ms), or null while one runs. */
  nextAt: number | null
}

/**
 * Whether the firewall answers: the API client reports an outage, which the app
 * shell shows over the page, unless the firewall is expected to be down (see
 * `expectDowntime`). Without one, single-firewall builds go by the health
 * check (useHealthStore); multi-admin builds, which have none, by outages only.
 *
 * Single-firewall builds also say when the connection is slow: a request timed
 * out although the firewall answers, until a health check that was sent after
 * it is answered. Multi-admin has no check that would say when that is over.
 */
export const useConnectionStore = defineStore('connection', () => {
  const health = multiMode ? null : useHealthStore()
  const outage = ref<Outage | null>(null)
  const slow = ref(false)
  const state = computed<ConnectionState>(() => {
    if (outage.value) return 'offline'
    if (!health) return 'online'
    if (health.isReachable === null) return 'unknown'
    if (!health.isReachable) return 'offline'
    return slow.value ? 'slow' : 'online'
  })

  if (health) {
    let slowAt = 0
    bus.on('api:slow', () => {
      slow.value = true
      slowAt = Date.now()
    })
    // Not a check from before: its answer may be the very one that showed the
    // firewall up while another request timed out.
    watch(
      () => health.lastAnsweredSentAt,
      (sentAt) => {
        if (sentAt !== null && sentAt > slowAt) slow.value = false
      }
    )
  }

  /** A restart or shutdown that was asked for here explains the outage. */
  const restarting = computed(() => health?.rebootPending ?? false)

  bus.on('api:unreachable', ({ cause }) => {
    outage.value = { attempt: 0, nextAt: null, ...outage.value, cause }
  })
  bus.on('api:retrying', ({ attempt, nextAt }) => {
    if (outage.value) outage.value = { ...outage.value, attempt, nextAt }
  })
  bus.on('api:restored', () => {
    outage.value = null
  })

  /** Who expects the firewall to be down now: a reboot that shows its own progress. */
  const holds = shallowReactive(new Set<symbol>())
  const downtimeExpected = computed(() => holds.size > 0)

  /**
   * The firewall is expected to be down until the returned function is called:
   * the app shell does not show an outage meanwhile (it is still followed).
   * Once nobody expects it any more, a firewall still taken for down is checked
   * at once, so that the outage does not show while it already answers.
   */
  function expectDowntime(): () => void {
    const hold = Symbol('downtime')
    holds.add(hold)
    return () => {
      if (!holds.delete(hold) || holds.size > 0) return
      if (outage.value) recheck()
    }
  }

  return { state, outage, restarting, downtimeExpected, expectDowntime }
})
