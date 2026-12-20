/** One slice of a `DonutChart`. */
export interface Slice {
  label: string
  value: number
}

/**
 * Each slice's share of the slices shown (a legend click hides one), from 0
 * to 1, or null where it gets no label: hidden, or too thin for one, as
 * upstream's pie charts (nvd3 `labelThreshold`).
 */
export function sliceShares(
  values: readonly number[],
  shown: (index: number) => boolean,
  threshold = 0.05
): (number | null)[] {
  const total = values.reduce((sum, value, i) => (shown(i) ? sum + value : sum), 0)
  return values.map((value, i) => {
    if (!shown(i) || total <= 0) return null
    const share = value / total
    return share >= threshold ? share : null
  })
}
