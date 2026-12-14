import { ref } from 'vue'
import { defineStore } from 'pinia'
import { isFirewallReachable } from '@/lib/connection'

export type ConnectionState = 'unknown' | 'online' | 'offline'

/** Whether the firewall answers. The top bar checks it periodically. */
export const useConnectionStore = defineStore('connection', () => {
  const state = ref<ConnectionState>('unknown')

  async function check() {
    state.value = (await isFirewallReachable()) ? 'online' : 'offline'
  }

  return { state, check }
})
