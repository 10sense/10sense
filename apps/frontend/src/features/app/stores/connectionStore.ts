import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { retryNow as retryApi } from '@/lib/api'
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
 * API client reports an outage, which the app shell shows over the page.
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

  async function check() {
    probed.value = (await isFirewallReachable()) ? 'online' : 'offline'
  }

  /** Checks at once whether the API answers again, during an outage. */
  function retryNow() {
    retryApi()
  }

  return { state, outage, check, retryNow }
})
