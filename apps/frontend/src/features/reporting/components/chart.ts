/** One line of a `TimeChart`. */
export interface TimeSeries {
  name: string
  /** Colour slot (see `dataColor`): it stays with the series whatever else is shown. */
  slot: number
  /** null where there is none. */
  values: (number | null)[]
  /** Writes out its values; by default as the chart does. */
  format?: (value: number) => string
}

/** One line, or kind of dots, of a `LiveChart`. */
export interface LiveSeries {
  name: string
  slot: number
  /** `time` in milliseconds. */
  points: { time: number; value: number; label?: string }[]
}

/** One bar of a `BarChart`, largest first; `note` is shown instead of the value. */
export interface Bar {
  label: string
  value: number
  note?: string
}

/** The smallest round number (1, 2, 2.5 or 5 times a power of ten) that is at least `value`. */
export function roundUp(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  return power * ([1, 2, 2.5, 5, 10].find((m) => m * power >= value) ?? 10)
}

/**
 * About four round steps of a scale from `low` (0 or less) to `high` (0 or more),
 * none smaller than `minStep`.
 */
export function linearTicks(low: number, high: number, minStep = 0): number[] {
  const step = Math.max(minStep, roundUp((high - low) / 4))
  const from = Math.floor(low / step)
  const to = Math.ceil(high / step)
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}
