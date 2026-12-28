import { afterEach, describe, expect, it, vi } from 'vitest'
import { Chart, type TooltipItem } from 'chart.js'
// Registers the parts, as `ChartView` does before it sets the defaults.
import '../chartjs'
import { hiddenByLabel, type ChartKind, type ChartSet } from '../chartjs'
import { paint, setChartDefaults, tooltipLabel } from '../frame'
import type { VuetifyTheme } from '../theme'

const theme = {
  dark: false,
  colors: {
    'on-surface': '#000',
    surface: '#FFFFFF',
    'surface-light': '#EEEEEE',
    'data-1': '#1192e8',
    'data-3': '#6929c4',
    'on-data-1': '#000',
    'on-data-3': '#fff',
  },
  variables: { 'border-color': '#000000', 'border-opacity': 0.12 },
} as unknown as VuetifyTheme

describe('paint', () => {
  it('draws a dataset in its colour slot, an area under it faint', () => {
    const set = { label: 'LAN', colorSlot: 3, fill: 'origin', areaOpacity: 0.1, data: [] }
    expect(paint(theme, set as ChartSet, 0)).toMatchObject({
      id: '0',
      borderColor: '#6929c4',
      backgroundColor: '#6929c4',
      fill: { target: 'origin', above: 'rgba(105, 41, 196, 0.1)' },
    })
  })

  it('keeps a stack filling down to the line before', () => {
    const set = { colorSlot: 1, fill: '-1', id: 's1', data: [] } as ChartSet
    expect(paint(theme, set, 1)).toMatchObject({ id: 's1', fill: { target: '-1' } })
  })

  it('paints the slices of a donut each in its slot, apart in the surface colour', () => {
    const set = { colorSlots: [1, 3], data: [1, 2] } as ChartSet
    expect(paint(theme, set, 0)).toMatchObject({
      backgroundColor: ['#1192e8', '#6929c4'],
      borderColor: '#FFFFFF',
      datalabels: { color: ['#000', '#fff'] },
    })
  })

  it('paints the empty part of a gauge in the track colour', () => {
    const set = { colorSlots: [1, null], data: [1, 2] } as ChartSet
    expect(paint(theme, set, 0)).toMatchObject({
      backgroundColor: ['#1192e8', theme.colors['surface-light']],
    })
  })

  it('leaves a dataset without a slot as it is', () => {
    const set = { label: 'x', borderColor: 'red', data: [] } as ChartSet
    expect(paint(theme, set, 2)).toEqual({ ...set, id: '2' })
  })
})

describe('tooltipLabel', () => {
  const item = (dataset: Partial<ChartSet>, extra: object = {}) =>
    ({
      dataset,
      dataIndex: 1,
      formattedValue: '7',
      label: 'pass',
      ...extra,
    }) as unknown as TooltipItem<ChartKind>

  it('writes the value as the dataset says, after its name', () => {
    expect(tooltipLabel(item({ label: 'LAN', describe: (i) => `${i} Mbps` }))).toBe('LAN: 1 Mbps')
    expect(tooltipLabel(item({ label: 'LAN' }))).toBe('LAN: 7')
  })

  it('names a slice by itself, and a dot as its dataset says', () => {
    expect(tooltipLabel(item({ label: 'Actions', colorSlots: [1, 2] }))).toBe('pass: 7')
    expect(tooltipLabel(item({ label: 'WAN', itemName: (i) => `WAN 10.0.0.${i}` }))).toBe(
      'WAN 10.0.0.1: 7'
    )
  })
})

describe('setChartDefaults', () => {
  afterEach(() => setChartDefaults(theme))

  it('draws text, lines and the tooltip of every chart in the theme colours', () => {
    setChartDefaults(theme)
    expect(Chart.defaults.color).toBe('rgba(0, 0, 0, 0.6)')
    expect(Chart.defaults.borderColor).toBe('rgba(0, 0, 0, 0.12)')
    expect(Chart.defaults.plugins.tooltip).toMatchObject({
      backgroundColor: '#EEEEEE',
      bodyColor: '#000',
    })
    expect(Chart.defaults.plugins.tooltip.callbacks.label).toBe(tooltipLabel)
    expect(Chart.defaults.animation).not.toBe(false)
  })

  it('does not animate for those who would rather have no motion', () => {
    setChartDefaults(theme, { still: true })
    expect(Chart.defaults.animation).toBe(false)
  })
})

describe('hiddenByLabel', () => {
  const chart = (labels: string[], hidden: number[] = []) => {
    const hiddenAt = new Set(hidden)
    return {
      data: { labels },
      getDataVisibility: (i: number) => !hiddenAt.has(i),
      toggleDataVisibility: vi.fn((i: number) => {
        if (!hiddenAt.delete(i)) hiddenAt.add(i)
      }),
    }
  }
  const update = (one: ReturnType<typeof chart>) =>
    (hiddenByLabel.beforeUpdate as (chart: unknown) => void)(one)

  it('keeps a hidden slice hidden by its label when the categories change', () => {
    const one = chart(['a', 'b', 'c'], [1])
    update(one)
    one.data.labels = ['c', 'x', 'b']
    update(one)
    expect([0, 1, 2].map(one.getDataVisibility)).toEqual([true, true, false])
  })

  it('shows again what is no longer there', () => {
    const one = chart(['a', 'b'], [1])
    update(one)
    one.data.labels = ['a']
    update(one)
    expect(one.getDataVisibility(1)).toBe(true)
  })

  it('leaves the same categories as they are', () => {
    const one = chart(['a', 'b'], [1])
    update(one)
    update(one)
    expect(one.toggleDataVisibility).not.toHaveBeenCalled()
  })
})
