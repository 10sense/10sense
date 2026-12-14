/**
 * Whether a click on a list row is a click on the row itself. Controls in the
 * row (links, buttons, checkboxes and their labels) handle their own clicks,
 * and selecting text isn't a click.
 */
export function isRowClick(event: Event): boolean {
  const target = event.target as Element
  if (target.closest('a, button, input, label, select, textarea')) return false
  return !window.getSelection()?.toString()
}
