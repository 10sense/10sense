import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isReactive } from 'vue'
import { liveSource, matchesRow } from '../liveSource'
import { liveChart } from '../presets/liveChart'
import { sparkline } from '../presets/sparkline'

const rows = [
  { time: 1000, interfaceId: 'lan', address: '10.0.0.1', in: 5 },
  { time: 2000, interfaceId: 'wan', address: '10.0.0.2', in: 7 },
  { time: 3000, interfaceId: 'lan', address: '10.0.0.3', in: 0 },
]
const format = (value: number) => `${value} b/s`
const source = liveSource(['time', 'interfaceId', 'address', 'in'], rows, [
  {
    name: 'LAN',
    colorSlot: 2,
    value: 'in',
    where: [{ dimension: 'interfaceId', '=': 'lan' }],
    label: 'address',
    format,
  },
  {
    name: 'WAN',
    colorSlot: 1,
    value: 'in',
    where: [{ dimension: 'interfaceId', '=': 'wan' }],
    format,
  },
])
const time = { seconds: 20, delay: 2000 }
// All rows are in view, the window reaching back to 1000 - 20 s.
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(3000)
})
afterEach(() => {
  vi.useRealTimers()
})
const scales = (config: ReturnType<typeof liveChart>) =>
  config.options.scales as Record<string, Record<string, unknown>>

describe('matchesRow', () => {
  it('holds a row to every condition', () => {
    expect(matchesRow(rows[0]!, [{ dimension: 'interfaceId', '=': 'lan' }])).toBe(true)
    expect(
      matchesRow(rows[2]!, [
        { dimension: 'interfaceId', '=': 'lan' },
        { dimension: 'in', '>': 0 },
      ])
    ).toBe(false)
    expect(matchesRow(rows[1]!)).toBe(true)
  })
})

describe('liveChart', () => {
  it('draws the rows of each line at their times', () => {
    const config = liveChart(source, { ...time, format })
    expect(config.data.datasets[0]!.data).toEqual([
      { x: 1000, y: 5 },
      { x: 3000, y: 0 },
    ])
    expect(config.data.datasets[1]!.data).toEqual([{ x: 2000, y: 7 }])
    expect(isReactive(source.rows)).toBe(false)
  })

  it('leaves out rows gone by, but the one where the line comes in', () => {
    vi.setSystemTime(2000 + 2000 + 20_000)
    const config = liveChart(source, { ...time, format })
    // The window starts at 2000: LAN's 1000 is where its line comes in.
    expect(config.data.datasets[0]!.data).toEqual([
      { x: 1000, y: 5 },
      { x: 3000, y: 0 },
    ])
    vi.setSystemTime(3500 + 2000 + 20_000)
    const later = liveChart(source, { ...time, format })
    expect(later.data.datasets[0]!.data).toEqual([{ x: 3000, y: 0 }])
    expect(later.data.datasets[0]!.describe!(0)).toBe('0 b/s')
    expect(later.data.datasets[1]!.data).toEqual([{ x: 2000, y: 7 }])
  })

  it('points at every line at a time, or at one dot', () => {
    expect(liveChart(source, { ...time, format }).options.interaction).toEqual({
      mode: 'nearest',
      intersect: false,
      axis: 'x',
    })
    expect(liveChart(source, { ...time, format, dots: true }).options.interaction).toEqual({
      mode: 'nearest',
      intersect: false,
    })
  })

  it('scrolls with the clock as upstream, new values not stopping it', () => {
    const config = liveChart(source, { ...time, format, step: 10 })
    expect(config.updateMode).toBe('quiet')
    expect(scales(config).x).toMatchObject({
      type: 'realtime',
      realtime: { duration: 20_000, delay: 2000 },
      ticks: { stepSize: 10 },
    })
    // The streaming plugin shortens the labels with the data.
    expect(config.data.labels).toEqual([])
    expect(config.options.plugins?.legend).toEqual({ display: false })
  })

  it('draws lines with an area, or dots named by their host', () => {
    const lines = liveChart(source, { ...time, format })
    expect(lines.type).toBe('line')
    expect(lines.data.datasets[0]).toMatchObject({ label: 'LAN', colorSlot: 2, fill: 'origin' })
    const dots = liveChart(source, { ...time, format, dots: true })
    expect(dots.type).toBe('scatter')
    expect(dots.data.datasets[0]!.itemName!(1)).toBe('LAN 10.0.0.3')
    expect(dots.data.datasets[0]!.describe!(0)).toBe('5 b/s')
  })

  it('fits the scale to the values in whole units, or has the top it is given', () => {
    expect(scales(liveChart(source, { ...time, format })).y).toMatchObject({
      min: 0,
      ticks: { precision: 0 },
    })
    expect(scales(liveChart(source, { ...time, format, max: 1e9 })).y).toMatchObject({
      min: 0,
      max: 1e9,
      ticks: { stepSize: 2.5e8 },
    })
  })
})

describe('sparkline', () => {
  it('is the first line alone, without axes, scrolling with the clock', () => {
    const config = sparkline(source, { seconds: 60, delay: 5000 })
    expect(config.data.datasets).toHaveLength(1)
    expect(config.data.datasets[0]).toMatchObject({ label: 'LAN', fill: 'origin' })
    expect(scales(config).x).toMatchObject({ type: 'realtime', display: false })
    expect(scales(config).y).toMatchObject({ display: false, min: 0 })
    expect(config.updateMode).toBe('quiet')
  })
})
