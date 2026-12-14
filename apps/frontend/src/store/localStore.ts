import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'

/** State kept in this browser across visits. Never put secrets here. */
export const useLocalStore = defineStore('local', () => {
  const username = useLocalStorage('10sense.login.username', '')
  return { username }
})
