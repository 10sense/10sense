import type { ChartConfig, ChartSet } from '../chartjs'
import type { LiveSource } from '../liveSource'
import { clockTime, liveDataset, realtimeScale, type LiveTime } from './live'

export interface LiveChartOptions extends LiveTime {
  /** Writes out the scale's values. */
  format: (value: number) => string
  /** Dots, for what is only measured now and then; lines by default. */
  dots?: boolean
  /** The top of the scale; it fits the values by default. */
  max?: number
  /** Between the ticks of the time, in seconds: upstream's 5, or the interval when longer. */
  step?: number
}

/**
 * The last seconds, scrolling with the clock as upstream's traffic graphs:
 * lines with a faint area, or dots. New values come in without stopping the
 * scroll (`quiet`). Its legend is elsewhere on the page (the interfaces chosen).
 */
export function liveChart(
  source: LiveSource,
  { seconds, delay, format, dots = false, max, step = 5 }: LiveChartOptions
): ChartConfig {
  const datasets = source.lines.map(
    (line, i): ChartSet => ({
      ...liveDataset(source, line, i, { seconds, delay }),
      ...(dots ? { pointRadius: 4, pointHoverRadius: 5 } : { fill: 'origin', pointRadius: 0 }),
    })
  )
  return {
    type: dots ? 'scatter' : 'line',
    updateMode: 'quiet',
    // The streaming plugin shortens the labels with the data: there must be some, if none.
    data: { labels: [], datasets },
    options: {
      // Lines: every one at the time pointed at (a poll measures all at once); dots: the one.
      interaction: { mode: 'nearest', intersect: false, ...(!dots && { axis: 'x' as const }) },
      elements: { line: { borderWidth: 1.5, cubicInterpolationMode: 'monotone' } },
      plugins: { legend: { display: false } },
      scales: {
        x: {
          ...realtimeScale({ seconds, delay }),
          time: clockTime,
          ticks: { stepSize: step, maxRotation: 0 },
        },
        y: {
          type: 'linear',
          min: 0,
          ...(max && { max }),
          ticks: {
            // Whole units: a scale of a few bits has no use for 0.25.
            ...(max ? { stepSize: max / 4 } : { precision: 0 }),
            callback: (value) => format(Number(value)),
          },
        },
      },
    },
  }
}
