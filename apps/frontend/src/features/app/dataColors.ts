/** How many colours `css/data-colors.css` has. */
const COUNT = 14

/**
 * The colour in a slot, counted from 1, and the colour of text on it. There
 * are no more colours than that, so they start over.
 */
export function dataColor(slot: number): { color: string; text: string } {
  const name = `--data-${((slot - 1) % COUNT) + 1}`
  return { color: `var(${name})`, text: `var(${name}-text)` }
}
