import { defineStore } from 'pinia'
import { useDark, useLocalStorage } from '@vueuse/core'

/** Layout state of the app shell. Holds no firewall data. */
export const useShellStore = defineStore('shell', () => {
  // Keyed by panel (`section:<id>` for tier 1, `context:<route name>` for tier 2).
  const collapsed = useLocalStorage<Record<string, boolean>>('10sense.shell.collapsed', {})

  // App.vue switches Vuetify's theme with it. `data-theme` on <html> is for the app's own
  // CSS variables (main.css, data-colors.css), which also reach what is teleported out of v-app.
  const dark = useDark({ attribute: 'data-theme', valueDark: 'dark', valueLight: 'light' })

  function isCollapsed(key: string): boolean {
    return collapsed.value[key] === true
  }

  function setCollapsed(key: string, value: boolean) {
    collapsed.value = { ...collapsed.value, [key]: value }
  }

  function toggleTheme() {
    dark.value = !dark.value
  }

  return { collapsed, dark, isCollapsed, setCollapsed, toggleTheme }
})
