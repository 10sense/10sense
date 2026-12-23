import { computed } from 'vue'
import { defineStore } from 'pinia'
import { useDark, useLocalStorage, type BasicColorSchema } from '@vueuse/core'
import { isShellTint, tintColors, type ShellTint } from '../shellTints'

/** How the app looks in this browser, for the address it is opened at. */
interface Appearance {
  theme: BasicColorSchema
  tint: ShellTint | null
}

/** VueUse's own key, which had the theme before it was kept together with the tint. */
const FORMER_THEME_KEY = 'vueuse-color-scheme'

/** The theme kept under the former key, which goes. */
function takeFormerTheme(): BasicColorSchema {
  const theme = localStorage.getItem(FORMER_THEME_KEY)
  localStorage.removeItem(FORMER_THEME_KEY)
  return theme === 'light' || theme === 'dark' ? theme : 'auto'
}

/** Layout state of the app shell. Holds no firewall data. */
export const useShellStore = defineStore('shell', () => {
  // The section drawer collapsed into a rail by the user, beside the content (from md
  // up). Below md it overlays the page and starts closed each time, so that is not kept.
  const sectionNavRail = useLocalStorage('10sense.shell.section-nav-rail', false)

  const appearance = useLocalStorage<Appearance>(
    '10sense.shell.appearance',
    { theme: takeFormerTheme(), tint: null },
    { mergeDefaults: true }
  )

  // App.vue switches Vuetify's theme with it, and with that the theme's colours and variables.
  const dark = useDark({
    attribute: 'data-theme',
    valueDark: 'dark',
    valueLight: 'light',
    storageRef: computed({
      get: () => appearance.value.theme,
      set: (theme) => (appearance.value = { ...appearance.value, theme }),
    }),
  })

  function toggleTheme() {
    dark.value = !dark.value
  }

  /** The shell's tint, to tell this firewall's tabs from others'. */
  const tint = computed({
    get: () => (isShellTint(appearance.value.tint) ? appearance.value.tint : null),
    set: (tint) => (appearance.value = { ...appearance.value, tint }),
  })
  /** The theme colours it gives the shell; without a tint the shell has its own. */
  const colors = computed(() => (tint.value ? tintColors(tint.value) : null))

  return { sectionNavRail, dark, toggleTheme, tint, colors }
})
