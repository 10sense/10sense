import { describe, expect, it } from 'vitest'
import { isReactive } from 'vue'
import { categorySource } from '../categorySource'
import { pie } from '../presets/pie'

const format = (value: number) => `${value} B`
const source = categorySource(
  'Ports',
  [
    { label: '443', value: 900 },
    { label: '53', value: 100 },
  ],
  format
)

type Context = {
  dataIndex: number
  chart: { data: { datasets: { data: number[] }[] }; getDataVisibility: (i: number) => boolean }
}
type Labels = { formatter: (value: number, context: Context) => string }
const labels = (config: ReturnType<typeof pie>) =>
  (config.options.plugins as unknown as { datalabels: Labels }).datalabels

describe('categorySource', () => {
  it('has the rows as they are, not reactive', () => {
    expect(source.dataset.dimensions).toEqual(['label', 'value'])
    expect(source.dataset.source).toHaveLength(2)
    expect(isReactive(source.dataset.source)).toBe(false)
  })
})

describe('pie', () => {
  const config = pie(source)

  it('is a donut of the categories in their slots, the legend beside it', () => {
    expect(config.type).toBe('doughnut')
    expect(config.data.labels).toEqual(['443', '53'])
    expect(config.data.datasets[0]).toMatchObject({
      label: 'Ports',
      colorSlots: [1, 2],
      data: [900, 100],
    })
    expect(config.options.plugins?.legend).toEqual({ position: 'right' })
    expect(config.data.datasets[0]!.describe!(1)).toBe('100 B')
  })

  it('labels slices with their share of those shown, not the thin ones', () => {
    const chart = (visible: boolean[]) => ({
      data: { datasets: [{ data: [900, 100] }] },
      getDataVisibility: (i: number) => visible[i]!,
    })
    const { formatter } = labels(config)
    expect(formatter(900, { dataIndex: 0, chart: chart([true, true]) })).toBe('90%')
    expect(
      formatter(40, {
        dataIndex: 1,
        chart: { data: { datasets: [{ data: [900, 40] }] }, getDataVisibility: () => true },
      })
    ).toBe('')
    // The other slice hidden in the legend: this one is all.
    expect(formatter(100, { dataIndex: 1, chart: chart([false, true]) })).toBe('100%')
  })
})
