import { markRaw } from 'vue'
import type { ChartSet } from '../chartjs'
import { matchesRow, type LiveLine, type LiveSource } from '../liveSource'

/** How a live chart scrolls: what it shows, and how far behind the clock. */
export interface LiveTime {
  /** Shown, in seconds. */
  seconds: number
  /**
   * How far behind the clock it runs (ms), so that the next values are there
   * before they come into view: as upstream, the interval of the measurements.
   */
  delay: number
  /** Drawn so often a second; 30 by default, fewer where a pixel is minutes. */
  frameRate?: number
  /** Stands still where it is. */
  paused?: boolean
}

/**
 * An x scale that scrolls with the clock, as upstream's (chartjs-plugin-streaming).
 * It keeps every point: a point the plugin dropped would leave the tooltips
 * reading the one after it. `liveDataset` leaves out those already gone by.
 */
export const realtimeScale = ({ seconds, delay, frameRate, paused = false }: LiveTime) =>
  ({
    type: 'realtime',
    realtime: {
      duration: seconds * 1000,
      delay,
      ttl: Infinity,
      pause: paused,
      ...(frameRate && { frameRate }),
    },
  }) as const

/** Ticks on the second, for the last seconds. */
export const clockTime = {
  unit: 'second',
  minUnit: 'second',
  tooltipFormat: 'HH:mm:ss',
  displayFormats: { second: 'HH:mm:ss', minute: 'HH:mm:ss' },
} as const

/**
 * A line's rows in view as points at their times, and its values written out
 * for the tooltip. Only those in view, and the one before, where the line
 * comes in: the scale fits what is shown, not what the store still keeps.
 */
export function liveDataset(
  source: LiveSource,
  line: LiveLine,
  index: number,
  { seconds, delay }: Pick<LiveTime, 'seconds' | 'delay'>
): ChartSet {
  const since = Date.now() - delay - seconds * 1000
  const matching = (source.rows as Record<string, unknown>[]).filter((row) =>
    matchesRow(row, line.where)
  )
  const first = matching.findIndex((row) => Number(row.time) >= since)
  const rows = first === -1 ? matching.slice(-1) : matching.slice(Math.max(0, first - 1))
  const valueOf = (row: Record<string, unknown> | undefined) => Number(row?.[line.value] ?? 0)
  return {
    id: `${index}:${line.name}`,
    label: line.name,
    colorSlot: line.colorSlot,
    data: markRaw(rows.map((row) => ({ x: Number(row.time), y: valueOf(row) }))),
    describe: (i) => line.format(valueOf(rows[i])),
    ...(line.label && {
      itemName: (i: number) => `${line.name} ${String(rows[i]?.[line.label!] ?? '')}`.trim(),
    }),
  }
}
