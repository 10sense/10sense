import { nextTick } from 'vue'

/**
 * Runs an action that may take the keyboard focus away, by disabling or
 * removing the element that has it. The focus then goes back to that element, or
 * to `fallback` when it is gone. It stays where the user put it meanwhile, which
 * a click on the page's background takes away as well.
 */
export async function keepFocus(
  action: () => Promise<unknown>,
  fallback: () => HTMLElement | null | undefined
) {
  const start = document.activeElement
  if (!(start instanceof HTMLElement) || start === document.body) {
    await action()
    return
  }
  const focused = start

  let clickedElsewhere = false
  function onPointerDown({ target }: Event) {
    if (!(target instanceof Node && focused.contains(target))) clickedElsewhere = true
  }
  async function restore() {
    await nextTick()
    if (clickedElsewhere || document.activeElement !== document.body) return
    const target = focused.isConnected ? focused : fallback()
    target?.focus({ preventScroll: true })
  }

  document.addEventListener('pointerdown', onPointerDown, true)
  try {
    const running = action()
    await restore()
    await running
    await restore()
  } finally {
    document.removeEventListener('pointerdown', onPointerDown, true)
  }
}
