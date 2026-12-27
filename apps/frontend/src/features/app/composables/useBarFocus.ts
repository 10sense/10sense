import { onBeforeUnmount, onUnmounted } from 'vue'
import {
  unrefElement,
  useEventListener,
  useMutationObserver,
  type MaybeComputedElementRef,
} from '@vueuse/core'

const isDisabled = (el: HTMLElement) => el.matches(':disabled')

/**
 * Keeps the keyboard focus for a bar of actions, which take it away when they
 * disable their button or remove the bar. While its button is disabled the bar
 * itself has the focus, so it needs a `tabindex`; then the button again. Once
 * the component is gone, the page's content. Unlike `keepFocus`, the actions need
 * not be wrapped.
 */
export function useBarFocus(bar: MaybeComputedElementRef) {
  const element = () => unrefElement(bar) as HTMLElement | null | undefined

  /** The bar's button that has the focus, or gets it back once it is enabled. */
  let focused: HTMLElement | null = null

  useEventListener(element, 'focusin', ({ target }: FocusEvent) => {
    if (target !== element()) focused = target as HTMLElement
  })
  // The user moved on, unless the focus only went between the bar and its disabled button.
  useEventListener(element, 'focusout', ({ target, relatedTarget }: FocusEvent) => {
    const el = element()
    if (target === el ? relatedTarget === focused : relatedTarget === el) return
    if (target === el || (focused && !isDisabled(focused))) focused = null
  })

  useMutationObserver(
    element,
    () => {
      if (!focused?.isConnected) return
      const target = isDisabled(focused) ? element() : focused
      if (document.activeElement !== target) target?.focus({ preventScroll: true })
    },
    { subtree: true, attributeFilter: ['disabled'] }
  )

  // Asked before the bar goes: after that, nothing has the focus, or still the bar
  // while a transition takes it out.
  let left: HTMLElement | null = null
  onBeforeUnmount(() => {
    const el = element()
    if (el?.contains(document.activeElement)) left = el
  })
  onUnmounted(() => {
    const active = document.activeElement
    if (left && (active === document.body || left.contains(active)))
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
  })
}
