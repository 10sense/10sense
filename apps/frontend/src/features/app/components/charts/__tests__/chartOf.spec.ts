import { describe, expect, it, vi } from 'vitest'
import { categorySource, isEmptyCategories } from '../categorySource'
import type { ChartConfig } from '../chartjs'
import { chartOf } from '../chartOf'

const config: ChartConfig = { type: 'doughnut', data: { datasets: [] }, options: {} }
const source = (rows: { label: string; value: number }[]) => categorySource('Hits', rows, String)

describe('chartOf', () => {
  it('is nothing yet without a source, and builds no chart of it', () => {
    const build = vi.fn(() => config)
    expect(chartOf(undefined, build, isEmptyCategories)).toBeUndefined()
    expect(chartOf(null, build, isEmptyCategories)).toBeUndefined()
    expect(build).not.toHaveBeenCalled()
  })

  it('is no data for an empty source, and builds no chart of it', () => {
    const build = vi.fn(() => config)
    expect(chartOf(source([]), build, isEmptyCategories)).toBeNull()
    expect(build).not.toHaveBeenCalled()
  })

  it('is the chart built of a source with data', () => {
    const rows = source([{ label: 'pass', value: 3 }])
    const build = vi.fn(() => config)
    expect(chartOf(rows, build, isEmptyCategories)).toBe(config)
    expect(build).toHaveBeenCalledWith(rows)
  })
})
