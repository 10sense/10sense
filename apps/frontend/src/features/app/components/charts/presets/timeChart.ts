import { markRaw } from 'vue'
import { i18next } from '@shared/i18n'
import { formatMeasure } from '@/lib/format'
import type { ChartConfig, ChartSet } from '../chartjs'
import type { TimeSource } from '../timeSource'
import { realtimeScale, type LiveTime } from './live'

export interface TimeChartOptions {
  /** Areas on top of each other; gaps count as 0. Not with `logarithmic`. */
  stacked?: boolean
  /** log10(1 + value), so that 0 stays at the bottom. */
  logarithmic?: boolean
  /** Writes out the scale's values, and the lines' that have no format of their own. */
  format?: (value: number) => string
  /**
   * The last seconds, scrolling with the clock, the newest values coming in
   * without stopping it; the times the data has by default.
   */
  live?: LiveTime
}

/** log10(1 + value): 0 and what is below it are at the bottom. */
export const logScale = (value: number) => Math.log10(1 + Math.max(0, value))

/** About four steps of whole powers of ten, up to `top` (a log10). */
export function logSteps(top: number): { max: number; interval: number } {
  const highest = Math.max(1, Math.ceil(top))
  const interval = Math.max(1, Math.ceil(highest / 4))
  return { max: Math.ceil(highest / interval) * interval, interval }
}

/**
 * Lines over time, or areas on top of each other; the tooltip has every
 * line's value at the time pointed at. A single line without gaps has a faint
 * area under it.
 */
export function timeChart(
  { dataset, series }: TimeSource,
  { stacked = false, logarithmic = false, format = formatMeasure, live }: TimeChartOptions = {}
): ChartConfig {
  const isStacked = stacked && !logarithmic
  const times = dataset.source.time ?? []
  let top = 0
  const drawnAt = (value: number | null): number | null => {
    if (value === null) return isStacked ? 0 : null
    if (!logarithmic) return value
    const scaled = logScale(value)
    top = Math.max(top, scaled)
    return scaled
  }
  const datasets = series.map(({ name, colorSlot, dimension, format: own }, i): ChartSet => {
    const values = dataset.source[dimension] ?? []
    const hasArea = isStacked || (series.length === 1 && !values.includes(null))
    return {
      id: dimension,
      label: name,
      colorSlot,
      areaOpacity: isStacked ? 0.35 : 0.1,
      data: markRaw(times.map((x, j) => ({ x, y: drawnAt(values[j] ?? null) }))),
      fill: hasArea ? (isStacked && i > 0 ? '-1' : 'origin') : false,
      // Drawn at another value on a log scale or in a stack: the tooltip has the one it has.
      describe: (index) => {
        const value = values[index] ?? null
        return value === null ? '–' : (own ?? format)(value)
      },
    }
  })

  const dateFormat = new Intl.DateTimeFormat(i18next.language, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  })
  const steps = logSteps(top)
  return {
    type: 'line',
    ...(live && { updateMode: 'quiet' as const }),
    // The streaming plugin shortens the labels with the data: there must be some, if none.
    data: { ...(live && { labels: [] }), datasets },
    options: {
      interaction: { mode: 'index', intersect: false },
      elements: { point: { radius: 0, hoverRadius: 3 }, line: { borderWidth: 2 } },
      plugins: {
        legend: { display: series.length > 1, position: 'top', align: 'start' },
        tooltip: {
          callbacks: { title: ([item]) => (item ? dateFormat.format(item.parsed.x ?? 0) : '') },
        },
      },
      scales: {
        x: {
          ...(live ? realtimeScale(live) : { type: 'time' as const }),
          // On the 24-hour clock, as the rest of the app.
          time: { displayFormats: { minute: 'HH:mm', hour: 'HH:mm', day: 'MMM d' } },
          grid: { display: false },
          ticks: { maxRotation: 0, autoSkipPadding: 16 },
        },
        y: logarithmic
          ? {
              type: 'linear',
              min: 0,
              max: steps.max,
              // At k, there is 10^k - 1: written out as the power of ten it is next to.
              ticks: {
                stepSize: steps.interval,
                callback: (value) => format(value === 0 ? 0 : 10 ** Number(value)),
              },
            }
          : {
              type: 'linear',
              beginAtZero: true,
              stacked: isStacked,
              ticks: { maxTicksLimit: 5, callback: (value) => format(Number(value)) },
            },
      },
    },
  }
}
