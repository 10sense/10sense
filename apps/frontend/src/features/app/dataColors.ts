/*
 * Colours that tell things apart in data: interfaces, chart series, table
 * badges. Not for states (good, bad), which use the theme's colours.
 *
 * IBM Carbon's categorical palette for data visualization, with its light and
 * dark versions (Apache-2.0):
 * https://carbondesignsystem.com/data-visualization/color-palettes/
 * Reordered: the first seven are the easiest to tell apart, also when colour
 * blind. No palette this size is safe for that by itself: name things, too.
 *
 * Each is a theme colour, `data-1` … `data-14` (plugins/vuetify.ts), with the
 * colour of text on it as `on-data-<n>`: Vuetify's `bg-data-<n>` class sets both.
 */

/** Light and dark: the colour, then the colour of text on it. */
const PALETTE: Record<'light' | 'dark', [color: string, text: string][]> = {
  light: [
    ['#1192e8', '#000'],
    ['#8a3800', '#fff'],
    ['#6929c4', '#fff'],
    ['#b28600', '#000'],
    ['#005d5d', '#fff'],
    ['#198038', '#fff'],
    ['#ee538b', '#000'],
    ['#009d9a', '#000'],
    ['#002d9c', '#fff'],
    ['#9f1853', '#fff'],
    ['#a56eff', '#000'],
    ['#fa4d56', '#000'],
    ['#570408', '#fff'],
    ['#012749', '#fff'],
  ],
  dark: [
    ['#33b1ff', '#000'],
    ['#ba4e00', '#fff'],
    ['#8a3ffc', '#fff'],
    ['#d2a106', '#000'],
    ['#007d79', '#fff'],
    ['#6fdc8c', '#000'],
    ['#d12771', '#fff'],
    ['#08bdba', '#000'],
    ['#4589ff', '#000'],
    ['#ff7eb6', '#000'],
    ['#d4bbff', '#000'],
    ['#fa4d56', '#000'],
    ['#fff1f1', '#000'],
    ['#bae6ff', '#000'],
  ],
}

const COUNT = PALETTE.light.length

/** The theme's colours for the palette: `data-<n>` and `on-data-<n>`. */
export const dataThemeColors = (theme: 'light' | 'dark'): Record<string, string> =>
  Object.fromEntries(
    PALETTE[theme].flatMap(([color, text], i) => [
      [`data-${i + 1}`, color],
      [`on-data-${i + 1}`, text],
    ])
  )

/**
 * The colour in a slot, counted from 1, and the colour of text on it. There
 * are no more colours than that, so they start over. `name` is the theme
 * colour's (for `bg-<name>`); `color` and `text` are CSS colours.
 */
export function dataColor(slot: number): { name: string; color: string; text: string } {
  const name = `data-${((slot - 1) % COUNT) + 1}`
  return { name, color: `rgb(var(--v-theme-${name}))`, text: `rgb(var(--v-theme-on-${name}))` }
}
