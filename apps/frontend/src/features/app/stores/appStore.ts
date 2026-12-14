import { defineStore } from 'pinia'
import { ref } from 'vue'
import { bus } from '@/lib/bus'

export const useAppStore = defineStore('app', () => {
  const unauthorized = ref(false)

  bus.on('api:unauthorized', () => {
    unauthorized.value = true
  })

  /** Called before a retry, so a fixed key clears the warning. */
  function clearUnauthorized() {
    unauthorized.value = false
  }

  return { unauthorized, clearUnauthorized }
})
