import type { VueWrapper } from '@vue/test-utils'

/**
 * The errors on the page, or in `root`, as the user reads them: why something did
 * not load, in its place (`LoadErrorNotice`), or why an action failed. Not what
 * is hidden.
 */
export function shownErrors(root: VueWrapper | ParentNode = document) {
  const element: ParentNode = 'element' in root ? (root.element.parentNode ?? root.element) : root
  return [...element.querySelectorAll('.v-alert[role=alert]')]
    .filter((alert) => !alert.closest('[style*="display: none"]'))
    .map((alert) => alert.textContent?.trim() ?? '')
}
