/**
 * Focus handler of a searchable select: selects the chosen option's label, so
 * that typing starts a new search instead of adding to the label. Not when focus
 * returns from the open list: there, typing goes on with the search.
 */
export function selectOnFocus(event: FocusEvent) {
  const input = event.target as HTMLInputElement
  const from = event.relatedTarget as Element | null
  if (from?.closest('.v-autocomplete__content')) return
  // After the browser's own handling: a click puts the caret down once focus has moved.
  setTimeout(() => input.select())
}
