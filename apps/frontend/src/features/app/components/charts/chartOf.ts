import type { ChartConfig } from './chartjs'

/**
 * What a `ChartFrame` draws, of a source that may not be there yet: nothing
 * yet (undefined) while there is no source, no data (null) when it is empty,
 * else the chart built of it. `build` is only called for a source with data.
 */
export function chartOf<S>(
  source: S | null | undefined,
  build: (source: S) => ChartConfig,
  isEmpty: (source: S) => boolean
): ChartConfig | null | undefined {
  if (source == null) return undefined
  return isEmpty(source) ? null : build(source)
}
