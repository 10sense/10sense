import { Chart, type TooltipItem } from 'chart.js'
import type { ChartKind, ChartSet } from './chartjs'
import { chartColors, onSlotColor, slotColor, withOpacity, type VuetifyTheme } from './theme'

/** "LAN: 2 Mbps", from what the dataset says of its value (`describe`), or Chart.js's. */
export function tooltipLabel(item: TooltipItem<ChartKind>): string {
  const set = item.dataset as ChartSet
  const value = set.describe ? set.describe(item.dataIndex) : item.formattedValue
  // A value of its own colour (a slice) is named by itself.
  const name = set.itemName?.(item.dataIndex) ?? (set.colorSlots ? item.label : set.label)
  return name ? `${name}: ${value}` : value
}

/** Chart.js's own, for when motion is fine again. */
const ANIMATION = Chart.defaults.animation

/**
 * Every chart in the theme's colours, Chart.js's own way: its defaults. Text
 * and ticks take `color`, grid lines and axes `borderColor`; the tooltip
 * writes out values as the datasets say. No animation for those who would
 * rather have none. Charts drawn before take it when drawn again.
 */
export function setChartDefaults(theme: VuetifyTheme, { still = false } = {}) {
  const colors = chartColors(theme)
  Object.assign(Chart.defaults, {
    color: colors.text,
    borderColor: colors.border,
    maintainAspectRatio: false,
  })
  Chart.defaults.animation = still ? false : ANIMATION
  Chart.defaults.set('plugins.tooltip', {
    backgroundColor: colors.tooltip,
    titleColor: colors.onTooltip,
    bodyColor: colors.onTooltip,
    borderColor: colors.border,
    borderWidth: 1,
    callbacks: { label: tooltipLabel },
  })
  Chart.defaults.set('plugins.legend.labels', { boxWidth: 12 })
}

/**
 * A dataset in its colour slot, or its slices in theirs: the line or
 * dot in the colour, an area under a line (`fill`) faint in it; what is
 * written on a slice in the colour of text on it.
 */
export function paint(theme: VuetifyTheme, set: ChartSet, index: number): ChartSet {
  const { colorSlot, colorSlots, areaOpacity = 0.15 } = set
  // Only lines fill: `'origin'`, or `'-1'` down to the line before in a stack.
  const { fill } = set as { fill?: unknown }
  const id = set.id ?? String(index)
  if (colorSlots) {
    const colors = chartColors(theme)
    return {
      ...set,
      id,
      backgroundColor: colorSlots.map((slot) =>
        slot === null ? colors.track : slotColor(theme, slot)
      ),
      borderColor: colors.surface,
      datalabels: {
        color: colorSlots.map((slot) => (slot === null ? colors.text : onSlotColor(theme, slot))),
      },
    } as ChartSet
  }
  if (colorSlot === undefined) return { ...set, id }
  const color = slotColor(theme, colorSlot)
  return {
    ...set,
    id,
    borderColor: color,
    backgroundColor: color,
    ...(typeof fill === 'string' && {
      fill: { target: fill, above: withOpacity(color, areaOpacity) },
    }),
  } as ChartSet
}
