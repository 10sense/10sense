import { markRaw } from 'vue'

/** Values at the times of a chart, in order; null where there is none. */
export type Column = readonly (number | null)[]

/** A line of a chart over time, as an adapter makes it of a store's data. */
export interface TimeLine {
  name: string
  /** Colour slot (see `dataColor`): it stays with the line whatever else is shown. */
  colorSlot: number
  /** One per time. */
  values: Column
  /** Writes out its values in the tooltip; by default as the chart's scale does. */
  format?: (value: number) => string
}

/** What a time chart draws: keyed columns of values at the same times, and its lines. */
export interface TimeSource {
  dataset: {
    /** `time`, then a column per line: `s0`, `s1`, … (names may be the same twice). */
    dimensions: string[]
    /** Not reactive: a new source replaces it. */
    source: Record<string, Column>
  }
  series: (Omit<TimeLine, 'values'> & { dimension: string })[]
}

/**
 * The dataset of lines at the same times (milliseconds, ascending): what the
 * adapters of the stores make of their data.
 */
export function timeSource(times: readonly number[], lines: readonly TimeLine[]): TimeSource {
  const source: Record<string, Column> = { time: times }
  const series = lines.map(({ name, colorSlot, values, format }, i) => {
    const dimension = `s${i}`
    source[dimension] = values
    return { name, colorSlot, format, dimension }
  })
  return {
    dataset: {
      dimensions: ['time', ...series.map(({ dimension }) => dimension)],
      source: markRaw(source),
    },
    series,
  }
}

/** Whether there is anything to draw: times, and a line at them. */
export const isEmptySource = ({ dataset, series }: TimeSource) =>
  series.length === 0 || (dataset.source.time?.length ?? 0) === 0
