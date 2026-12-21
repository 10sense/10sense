import { describe, expect, it } from 'vitest'
import { isReactive } from 'vue'
import { categorySource, categoryText, isEmptyCategories } from '../categorySource'
import { pie } from '../presets/pie'
import { ranking, rankingHeight } from '../presets/ranking'

const format = (value: number) => `${value} B`
const source = categorySource(
  'Ports',
  [
    { label: '443', value: 900, note: '900 (90%)' },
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
    expect(source.dataset.dimensions).toEqual(['label', 'value', 'note'])
    expect(source.dataset.source).toHaveLength(2)
    expect(isReactive(source.dataset.source)).toBe(false)
    expect(isEmptyCategories(source)).toBe(false)
    expect(isEmptyCategories(categorySource('x', [], format))).toBe(true)
  })

  it('writes out a row by its note, or else its value', () => {
    expect([categoryText(source, 0), categoryText(source, 1), categoryText(source, 5)]).toEqual([
      '900 (90%)',
      '100 B',
      '',
    ])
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

describe('ranking', () => {
  const config = ranking(source)

  it('has a bar per category, the largest at the top, long names cut short', () => {
    expect(config.type).toBe('bar')
    expect(config.options).toMatchObject({
      indexAxis: 'y',
      // The row pointed at, not the bar nearest the pointer.
      interaction: { mode: 'index', axis: 'y' },
    })
    expect(config.data.datasets[0]).toMatchObject({ colorSlot: 1, data: [900, 100] })
    const long = ranking(categorySource('x', [{ label: 'a'.repeat(30), value: 1 }], format))
    const { callback } = (
      long.options.scales as { y: { ticks: { callback: (v: number, i: number) => string } } }
    ).y.ticks
    expect(callback(0, 0)).toBe(`${'a'.repeat(23)}…`)
  })

  it('writes the note or the value after each bar and in the tooltip', () => {
    const { formatter } = labels(config as ReturnType<typeof pie>)
    expect(formatter(900, { dataIndex: 0 } as Context)).toBe('900 (90%)')
    expect(config.data.datasets[0]!.describe!(1)).toBe('100 B')
  })

  it('is as high as its bars need', () => {
    expect(rankingHeight(source)).toBe(64)
    expect(rankingHeight(categorySource('x', [], format))).toBe(36)
  })
})
