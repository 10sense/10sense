import { nextTick } from 'vue'
import type { FormChecksContext } from './useFormChecks'

const CONTROLS = 'input, select, textarea'

/**
 * Focuses the field with the given element id, e.g. from an error summary's
 * link. The id may be that of a group of controls (MultiSelectField): then the
 * button that opens the group, if it has one, or else its first input, as a
 * group's help button is not what the user came for.
 */
export function focusField(id: string) {
  const el = document.getElementById(id)
  const control =
    document.getElementById(`${id}-toggle`) ?? el?.querySelector<HTMLElement>(CONTROLS) ?? el
  control?.focus()
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/**
 * Resolves once `root` has rendered and what moves in it has come to rest. When a
 * tab changes, Vuetify puts the scroll position back in the next frame, so that a
 * scroll before it is lost: the frame after that one is always later. Then a
 * sliding tab or an opening panel still changes the height. An endless animation,
 * such as a spinner, is not waited for.
 */
async function settled(root: Element) {
  await nextTick()
  await nextFrame()
  await nextFrame()
  // jsdom has no getAnimations.
  const moving = (root.getAnimations?.({ subtree: true }) ?? []).filter(
    ({ effect }) => effect?.getComputedTiming().endTime !== Infinity
  )
  await Promise.allSettled(moving.map(({ finished }) => finished))
}

/**
 * Focuses the first field in `root`, in the order of the page, that is marked
 * `aria-invalid`: its control, or of a group the first one in it, or else the
 * group. One that cannot take the focus, as it is out of sight, is passed over.
 * It waits for what the caller just changed, so that the focus scrolls to where
 * the field comes to rest (`settled`). It stays where the user puts it meanwhile.
 */
export async function focusFirstInvalid(root: Element) {
  const start = document.activeElement
  await settled(root)
  // On the page itself: what had the focus went, such as with its tab.
  const now = document.activeElement
  if (now !== start && now !== document.body) return
  for (const field of root.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) {
    const control = field.querySelector<HTMLElement>(CONTROLS) ?? field
    control.focus({ preventScroll: true })
    if (document.activeElement !== control) continue
    // To the middle, with its label: the focus alone may leave it under the top bar.
    // jsdom has no scrollIntoView.
    control.scrollIntoView?.({ block: 'center' })
    return
  }
}

/**
 * Save was pressed while a check fails: shows the message of every field that
 * holds the save (`FormChecksContext.reveal`) and goes to the first of them in
 * `root`, the form's element. Nothing is saved.
 */
export async function showFailures(
  checks: Pick<FormChecksContext, 'reveal'> | null,
  root: Element | undefined
) {
  checks?.reveal()
  if (root) await focusFirstInvalid(root)
}
