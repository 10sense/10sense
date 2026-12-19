import { defineStore } from 'pinia'
import { useDark, useLocalStorage } from '@vueuse/core'

/** Layout state of the app shell. Holds no firewall data. */
export const useShellStore = defineStore('shell', () => {
  // The section drawer collapsed into a rail by the user, beside the content (from md
  // up). Below md it overlays the page and starts closed each time, so that is not kept.
  const sectionNavRail = useLocalStorage('10sense.shell.section-nav-rail', false)

  // App.vue switches Vuetify's theme with it. `data-theme` on <html> is for the app's own
  // CSS variables (main.css, data-colors.css), which also reach what is teleported out of v-app.
  const dark = useDark({ attribute: 'data-theme', valueDark: 'dark', valueLight: 'light' })

  function toggleTheme() {
    dark.value = !dark.value
  }

  return { sectionNavRail, dark, toggleTheme }
})
