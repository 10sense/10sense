import { useEventListener } from '@vueuse/core'
import { isAskingToLeave } from '../leaveGuard'

/**
 * Closes a modal drawer on Escape, which Vuetify's drawer doesn't. A list or menu
 * that Escape closes first stops it (`SelectField`), or it comes from a menu
 * outside the drawer. Nor does it close over "Discard changes?", whose own Escape
 * comes here too until the focus is in it.
 */
export function useDrawerEscape(close: () => void, isOpen: () => boolean = () => true) {
  useEventListener(document, 'keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return
    if (isAskingToLeave.value) return
    const target = event.target as Element | null
    if (target?.closest?.('.v-overlay-container')) return
    close()
  })
}

/** Whether a drawer that closes has the focus to give back: in it, or nowhere. */
export function holdsFocus(drawer: Element | null): boolean {
  const focused = document.activeElement
  // Nowhere: the element that had it was disabled or hidden.
  return !focused || focused === document.body || !!drawer?.contains(focused)
}

/** Gives the focus back to what opened the drawer, or to the page's heading. */
export function returnFocus(trigger: Element | null, options?: FocusOptions) {
  const main = document.querySelector('main')
  for (const target of [trigger, main?.querySelector('h1'), main]) {
    if (!(target instanceof HTMLElement) || target === document.body) continue
    target.focus(options)
    // It does not take the focus when it is gone, disabled or not focusable.
    if (document.activeElement === target) return
  }
}
