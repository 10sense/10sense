import { unrefElement, useResizeObserver, type MaybeComputedElementRef } from '@vueuse/core'

/**
 * When a bar of the layout appears at the bottom of the page, or wraps, scrolls
 * the row that has the focus (or what has it, outside a table) clear of it.
 */
export function useRevealAboveBar(bar: MaybeComputedElementRef) {
  function reveal() {
    const el = unrefElement(bar) as HTMLElement | null | undefined
    const active = document.activeElement
    if (!el || !active?.closest('main') || el.contains(active)) return
    const target = active.closest('tr') ?? active
    // The page itself (`main`) has nothing to reveal.
    if (target.matches('main')) return
    // `offsetTop`: where the bar comes to rest, while a transition still moves it.
    if (target.getBoundingClientRect().bottom > el.offsetTop)
      target.scrollIntoView({ block: 'nearest' })
  }

  // In the next frame the layout knows the bar's height; then `v-main` grows by it, in a
  // transition: only after that is there room to scroll the last rows.
  useResizeObserver(bar, () =>
    requestAnimationFrame(async () => {
      const main = document.querySelector('main')
      await Promise.allSettled(main?.getAnimations().map(({ finished }) => finished) ?? [])
      reveal()
    })
  )
}
