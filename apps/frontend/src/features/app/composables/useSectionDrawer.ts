import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRouter } from 'vue-router'
import { useShellStore } from '../stores/shellStore'
import { useShellLayout } from './useShellLayout'

/**
 * Whether the section drawer (tier 1) is open. Modal, it is closed until its button
 * or the choice of a section in the rail opens it (the bottom bar only navigates), and
 * closes on any other navigation. Beside the
 * content it is always there, full or collapsed into a rail (remembered).
 */
export function useSectionDrawer(hasSection: () => boolean) {
  const shell = useShellStore()
  const { modalSection: modal } = useShellLayout()

  const modalOpen = shallowRef(false)
  watch(modal, () => (modalOpen.value = false))

  // The section's page comes first, and its drawer over it.
  let chosen: string | null = null
  /** A section's link was clicked in the rail. */
  function choose(event: MouseEvent, link: string) {
    // Not followed here: it opens in a new tab or window, or is downloaded.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    chosen = link
  }
  onScopeDispose(
    useRouter().afterEach((to, _from, failure) => {
      // Another navigation took over: that one decides.
      if (isNavigationFailure(failure, NavigationFailureType.cancelled)) return
      const open = (to.redirectedFrom ?? to).fullPath === chosen
      chosen = null
      // The current section leads to the page on screen: "duplicated", and opens too.
      if (isNavigationFailure(failure, NavigationFailureType.aborted)) return
      modalOpen.value = open && modal.value && hasSection()
    })
  )

  return {
    modal,
    choose,
    open: computed({
      get: () => !modal.value || modalOpen.value,
      set: (open: boolean) => {
        if (modal.value) modalOpen.value = open
      },
    }),
    rail: computed(() => !modal.value && shell.sectionNavRail),
    /** Shown in full: open as a modal, not a rail beside the content. */
    full: computed(() => (modal.value ? modalOpen.value : !shell.sectionNavRail)),
    toggle() {
      if (modal.value) modalOpen.value = !modalOpen.value
      else shell.sectionNavRail = !shell.sectionNavRail
    },
  }
}
