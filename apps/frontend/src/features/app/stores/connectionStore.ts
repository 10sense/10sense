import { computed, ref, shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { recheck } from '@/lib/api'
import { bus, type OutageCause } from '@/lib/bus'
import { isFirewallReachable } from '@/lib/connection'

export type ConnectionState = 'unknown' | 'online' | 'offline'

/** The firewall's API stopped answering; reads wait for it (see lib/apiRetry). */
export interface Outage {
  cause: OutageCause
  /** Failed checks so far. */
  attempt: number
  /** When the next check runs (epoch ms), or null while one runs. */
  nextAt: number | null
}

/**
 * Whether the firewall answers: the top bar checks it periodically, and the
 * API client reports an outage, which the app shell shows over the page,
 * unless the firewall is expected to be down (see `expectDowntime`).
 */
export const useConnectionStore = defineStore('connection', () => {
  const probed = ref<ConnectionState>('unknown')
  const outage = ref<Outage | null>(null)
  const state = computed<ConnectionState>(() => (outage.value ? 'offline' : probed.value))

  bus.on('api:unreachable', ({ cause }) => {
    outage.value = { attempt: 0, nextAt: null, ...outage.value, cause }
  })
  bus.on('api:retrying', ({ attempt, nextAt }) => {
    if (outage.value) outage.value = { ...outage.value, attempt, nextAt }
  })
  bus.on('api:restored', () => {
    outage.value = null
    probed.value = 'online'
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

  async function check() {
    probed.value = (await isFirewallReachable()) ? 'online' : 'offline'
  }

  return { state, outage, downtimeExpected, expectDowntime, check }
})
