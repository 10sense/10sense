import { computed, shallowRef, type ComputedRef, type Ref } from 'vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'

/**
 * The height from the top of `element` to the bottom of the window, less the
 * bottom padding of what it is in (the page's own, and the room `v-main` leaves for
 * a bar at the bottom): for the last part of a page, to fill the window with it and
 * scroll inside. At least `min`, and then the page scrolls too. Follows the window and what is
 * above the element. In pixels; undefined until mounted.
 */
export function useFillHeight(
  element: Readonly<Ref<HTMLElement | null>>,
  min = 0
): ComputedRef<number | undefined> {
  const room = shallowRef<number>()

  const around = computed(() => {
    const parents: HTMLElement[] = []
    for (let at = element.value?.parentElement; at; at = at.parentElement) parents.push(at)
    return parents
  })

  function measure() {
    // Not while hidden, e.g. behind a load error: it has no place then.
    if (!element.value || element.value.offsetParent === null) return
    const top = element.value.getBoundingClientRect().top + window.scrollY
    const padding = around.value.reduce(
      (sum, parent) => sum + (parseFloat(getComputedStyle(parent).paddingBottom) || 0),
      0
    )
    room.value = Math.floor(window.innerHeight - top - padding)
  }

  // Also called once for each when it starts. What is above the element resizes its parents.
  useResizeObserver(around, measure)
  useEventListener('resize', measure)

  return computed(() => (room.value === undefined ? undefined : Math.max(min, room.value)))
}
