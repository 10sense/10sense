import { computed } from 'vue'
import { useDisplay } from 'vuetify'

/** A window lower than this has no room for the rail: a phone held sideways. */
const LOW = 480

/** How the shell lays out its navigation in this window. */
export function useShellLayout() {
  const { smAndDown, mdAndDown, height } = useDisplay()
  return {
    /** The sections are a bar at the bottom, not the rail. */
    bottomBar: computed(() => smAndDown.value || height.value < LOW),
    /** The section's pages are a modal drawer over the page, not beside it. */
    modalSection: mdAndDown,
  }
}
