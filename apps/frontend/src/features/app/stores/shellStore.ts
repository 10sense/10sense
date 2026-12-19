import { defineStore } from 'pinia'
import { useDark, useLocalStorage } from '@vueuse/core'

/** Layout state of the app shell. Holds no firewall data. */
export const useShellStore = defineStore('shell', () => {
  // The section drawer collapsed into a rail by the user, beside the content (from md
  // up). Below md it overlays the page and starts closed each time, so that is not kept.
  const sectionNavRail = useLocalStorage('10sense.shell.section-nav-rail', false)

  // App.vue switches Vuetify's theme with it, and with that the theme's colours and variables.
  const dark = useDark({ attribute: 'data-theme', valueDark: 'dark', valueLight: 'light' })

  function toggleTheme() {
    dark.value = !dark.value
  }

  return { sectionNavRail, dark, toggleTheme }
})
