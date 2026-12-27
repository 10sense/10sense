import { dataThemeColors } from './dataColors'

/*
 * Tints of the app shell, to tell the tabs of several firewalls apart: six of the
 * data colours (dataColors.ts). Of the seven that are the easiest to tell apart, teal
 * is left out: as a tint it is too close to pink when colour blind.
 *
 * Each is three theme colours (plugins/vuetify.ts), `tint-bar-<tint>`,
 * `tint-panel-<tint>` and `tint-page-<tint>`, with the colour of text on them.
 */

/** The tints and their data colours, in the order they are offered in. */
const TINT_COLORS = {
  blue: 'data-1',
  rust: 'data-2',
  violet: 'data-3',
  gold: 'data-4',
  green: 'data-6',
  pink: 'data-7',
} as const

export type ShellTint = keyof typeof TINT_COLORS

export const shellTints = Object.keys(TINT_COLORS) as ShellTint[]

export const isShellTint = (value: unknown): value is ShellTint =>
  shellTints.includes(value as ShellTint)

/**
 * How much of its colour a tinted surface has: the top bar shows it, the navigation and
 * the page hint at it. With more on the page, coloured text there would be hard to read.
 */
const STRENGTH = { bar: 0.18, panel: 0.06, page: 0.04 }

/** Text on the page is as strong as without a tint: Vuetify's high emphasis. */
const PAGE_TEXT = 0.87

/**
 * What the tint is laid over: the surfaces' own colours, but for the dark top bar,
 * which is darker than its own #424242. Lighter, it would hide the status colours on it.
 */
const BASES = {
  light: { bar: '#EEEEEE', panel: '#FFFFFF', page: '#EEEEEE', text: '#000000' },
  dark: { bar: '#212121', panel: '#212121', page: '#171717', text: '#FFFFFF' },
}

/** `color` over `base`, both `#rrggbb`. */
export function blend(color: string, base: string, strength: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(color, i) * strength + channel(base, i) * (1 - strength)))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`
}

/** The theme's colours for the tinted surfaces. */
export function tintThemeColors(theme: 'light' | 'dark'): Record<string, string> {
  const colors = dataThemeColors(theme)
  const { bar, panel, page, text } = BASES[theme]
  return Object.fromEntries(
    shellTints.flatMap((tint) => {
      const color = colors[TINT_COLORS[tint]]!
      const pageColor = blend(color, page, STRENGTH.page)
      return [
        [`tint-bar-${tint}`, blend(color, bar, STRENGTH.bar)],
        [`on-tint-bar-${tint}`, text],
        [`tint-panel-${tint}`, blend(color, panel, STRENGTH.panel)],
        [`on-tint-panel-${tint}`, text],
        [`tint-page-${tint}`, pageColor],
        [`on-tint-page-${tint}`, blend(text, pageColor, PAGE_TEXT)],
      ]
    })
  )
}

/** The names of a tint's theme colours: undiluted (its dot), on the top bar, on the navigation, and on the page. */
export const tintColors = (tint: ShellTint) => ({
  full: TINT_COLORS[tint],
  bar: `tint-bar-${tint}`,
  panel: `tint-panel-${tint}`,
  page: `tint-page-${tint}`,
})
