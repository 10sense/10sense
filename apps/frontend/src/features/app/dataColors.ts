/**
 * Colours that tell things apart in data: interfaces, chart series, table
 * badges. Not for states (good, bad), which use the theme's colours.
 *
 * IBM Carbon's categorical palette for data visualization, with its light and
 * dark versions (Apache-2.0):
 * https://carbondesignsystem.com/data-visualization/color-palettes/
 * Reordered: the first seven are the easiest to tell apart, also when colour
 * blind. No palette this size is safe for that by itself: name things, too.
 *
 * Theme colours `data-<n>`; `on-data-<n>` is for text on the colour.
 */
type Pair = readonly [color: string, text: string]

const LIGHT: readonly Pair[] = [
  ['#1192e8', '#000000'],
  ['#8a3800', '#ffffff'],
  ['#6929c4', '#ffffff'],
  ['#b28600', '#000000'],
  ['#005d5d', '#ffffff'],
  ['#198038', '#ffffff'],
  ['#ee538b', '#000000'],
  ['#009d9a', '#000000'],
  ['#002d9c', '#ffffff'],
  ['#9f1853', '#ffffff'],
  ['#a56eff', '#000000'],
  ['#fa4d56', '#000000'],
  ['#570408', '#ffffff'],
  ['#012749', '#ffffff'],
]

const DARK: readonly Pair[] = [
  ['#33b1ff', '#000000'],
  ['#ba4e00', '#ffffff'],
  ['#8a3ffc', '#ffffff'],
  ['#d2a106', '#000000'],
  ['#007d79', '#ffffff'],
  ['#6fdc8c', '#000000'],
  ['#d12771', '#ffffff'],
  ['#08bdba', '#000000'],
  ['#4589ff', '#000000'],
  ['#ff7eb6', '#000000'],
  ['#d4bbff', '#000000'],
  ['#fa4d56', '#000000'],
  ['#fff1f1', '#000000'],
  ['#bae6ff', '#000000'],
]

/** How many colours there are. */
const COUNT = LIGHT.length

/** A theme's colours as Vuetify theme colours: `data-<n>`, and `on-data-<n>` for text on it. */
const asThemeColors = (palette: readonly Pair[]): Record<string, string> =>
  Object.fromEntries(
    palette.flatMap(([color, text], i) => [
      [`data-${i + 1}`, color],
      [`on-data-${i + 1}`, text],
    ])
  )

export const dataColorsLight = asThemeColors(LIGHT)
export const dataColorsDark = asThemeColors(DARK)

/**
 * The colour in a slot, counted from 1, and the colour of text on it. There
 * are no more colours than that, so they start over.
 */
export function dataColor(slot: number): { color: string; text: string } {
  const n = ((slot - 1) % COUNT) + 1
  return { color: `rgb(var(--v-theme-data-${n}))`, text: `rgb(var(--v-theme-on-data-${n}))` }
}
