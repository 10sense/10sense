import { i18next } from '@shared/i18n'
import type { ChartConfig } from '../chartjs'
import type { LiveSource } from '../liveSource'
import { clockTime, liveDataset, realtimeScale, type LiveTime } from './live'

/**
 * A small live chart of one line, without axes, scrolling with the clock:
 * pointing at it shows the value and the time it was measured.
 */
export function sparkline(source: LiveSource, time: LiveTime): ChartConfig {
  const [line] = source.lines
  const clock = new Intl.DateTimeFormat(i18next.language, { timeStyle: 'medium' })
  return {
    type: 'line',
    updateMode: 'quiet',
    // The streaming plugin shortens the labels with the data: there must be some, if none.
    data: {
      labels: [],
      datasets: line
        ? [{ ...liveDataset(source, line, 0, time), fill: 'origin', pointRadius: 0 }]
        : [],
    },
    options: {
      interaction: { mode: 'nearest', intersect: false },
      elements: { line: { borderWidth: 1.5, cubicInterpolationMode: 'monotone' } },
      layout: { padding: { top: 6 } },
      plugins: {
        legend: { display: false },
        // On one line: a tooltip cannot leave the canvas, which is low.
        tooltip: {
          displayColors: false,
          padding: 4,
          callbacks: {
            title: () => '',
            label: (item) =>
              `${clock.format(item.parsed.x ?? 0)} · ${line?.format(item.parsed.y ?? 0) ?? ''}`,
          },
        },
      },
      scales: {
        x: { ...realtimeScale(time), time: clockTime, display: false },
        y: { type: 'linear', min: 0, display: false },
      },
    },
  }
}
