import type { ThemeInstance } from 'vuetify'
import { dataColor } from '@/features/app/dataColors'

/** A Vuetify theme as `useTheme().current` has it: its colours as hex strings. */
export type VuetifyTheme = ThemeInstance['current']['value']

/** A theme colour as a CSS colour; a canvas cannot read the theme's variables. */
export function themeColor(theme: VuetifyTheme, name: string): string {
  const value = theme.colors[name]
  return typeof value === 'string' ? value : '#000000'
}

/** `#rrggbb`, or `#rgb` as Vuetify keeps some (`on-surface`), with an opacity, as `rgba()`. */
export function withOpacity(hex: string, opacity: number): string {
  const digits = hex.slice(1)
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}

const opacity = (theme: VuetifyTheme, name: string, fallback: number): number => {
  const value = Number(theme.variables[name])
  return Number.isFinite(value) ? value : fallback
}

/** The colour in a slot (see `dataColor`) of the theme. */
export const slotColor = (theme: VuetifyTheme, slot: number): string =>
  themeColor(theme, dataColor(slot).name)

/** The colour of text on a slot's colour: dark on the light ones. */
export const onSlotColor = (theme: VuetifyTheme, slot: number): string =>
  themeColor(theme, `on-${dataColor(slot).name}`)

/** The colours a chart is drawn in, besides its data: of the theme, as Chart.js takes them. */
export interface ChartColors {
  /** Labels and ticks: the theme's medium emphasis. */
  text: string
  /** Grid lines and axes, as Vuetify's `border` class draws them. */
  border: string
  /** Of the tooltip, and on it. */
  tooltip: string
  onTooltip: string
  /** Between slices of a donut. */
  surface: string
  /** The empty part of a gauge. */
  track: string
}

/** The colours of a chart in a Vuetify theme. */
export function chartColors(theme: VuetifyTheme): ChartColors {
  const onSurface = themeColor(theme, 'on-surface')
  return {
    text: withOpacity(onSurface, opacity(theme, 'medium-emphasis-opacity', 0.6)),
    // A variable, not a colour: `#000000` or `#FFFFFF`, as Vuetify's `border` class draws it.
    border: withOpacity(
      String(theme.variables['border-color'] ?? onSurface),
      opacity(theme, 'border-opacity', 0.12)
    ),
    tooltip: themeColor(theme, 'surface-light'),
    onTooltip: onSurface,
    surface: themeColor(theme, 'surface'),
    track: themeColor(theme, 'surface-light'),
  }
}
