import { describe, expect, it } from 'vitest'
import { isReactive } from 'vue'
import { logScale, logSteps, timeChart } from '../presets/timeChart'
import { isEmptySource, timeSource } from '../timeSource'

const times = [1000, 2000, 3000]
const source = (lines = 2) =>
  timeSource(
    times,
    [
      { name: 'LAN', colorSlot: 3, values: [1, null, 99], format: (v: number) => `${v} ms` },
      { name: 'WAN', colorSlot: 1, values: [2, 4, 9] },
    ].slice(0, lines)
  )

describe('timeSource', () => {
  it('keys a column per line after the times, names aside', () => {
    const { dataset, series } = source()
    expect(dataset.dimensions).toEqual(['time', 's0', 's1'])
    expect(dataset.source).toEqual({ time: times, s0: [1, null, 99], s1: [2, 4, 9] })
    expect(series.map(({ name, colorSlot, dimension }) => [name, colorSlot, dimension])).toEqual([
      ['LAN', 3, 's0'],
      ['WAN', 1, 's1'],
    ])
    expect(isEmptySource(source())).toBe(false)
    expect(isEmptySource(timeSource([], []))).toBe(true)
    // Times without any line: nothing to draw either.
    expect(isEmptySource(timeSource(times, []))).toBe(true)
  })
})

type Point = { x: number; y: number | null }
const points = (config: ReturnType<typeof timeChart>, line: number) =>
  config.data.datasets[line]!.data as Point[]
const scales = (config: ReturnType<typeof timeChart>) =>
  config.options.scales as Record<string, Record<string, unknown>>

describe('timeChart', () => {
  it('draws a line per series along a time axis, gaps left open', () => {
    const config = timeChart(source())
    expect(config.type).toBe('line')
    expect(scales(config).x).toMatchObject({ type: 'time' })
    expect(config.options.interaction).toEqual({ mode: 'index', intersect: false })
    expect(config.data.datasets).toHaveLength(2)
    expect(config.data.datasets[0]).toMatchObject({
      id: 's0',
      label: 'LAN',
      colorSlot: 3,
      fill: false,
    })
    expect(points(config, 0)).toEqual([
      { x: 1000, y: 1 },
      { x: 2000, y: null },
      { x: 3000, y: 99 },
    ])
    expect(isReactive(points(config, 0))).toBe(false)
  })

  it('has a legend for more than one line', () => {
    expect(timeChart(source()).options.plugins?.legend).toMatchObject({ display: true })
    expect(timeChart(source(1)).options.plugins?.legend).toMatchObject({ display: false })
  })

  it('has a faint area under a single line without gaps', () => {
    const single = timeSource(times, [{ name: 'CPU', colorSlot: 1, values: [1, 2, 3] }])
    expect(timeChart(single).data.datasets[0]).toMatchObject({ fill: 'origin', areaOpacity: 0.1 })
  })

  it('stacks areas, each down to the one before, counting gaps as 0', () => {
    const config = timeChart(source(), { stacked: true })
    expect(points(config, 0).map(({ y }) => y)).toEqual([1, 0, 99])
    expect(config.data.datasets.map((set) => (set as { fill?: unknown }).fill)).toEqual([
      'origin',
      '-1',
    ])
    expect(config.data.datasets[0]).toMatchObject({ areaOpacity: 0.35 })
    expect(scales(config).y).toMatchObject({ stacked: true })
  })

  it('draws log10(1 + value) on a log scale, the tooltip reading the value itself', () => {
    const config = timeChart(source(), { logarithmic: true, stacked: true })
    expect(points(config, 0).map(({ y }) => y)).toEqual([logScale(1), null, 2])
    // Not stacked on a log scale.
    expect(config.data.datasets[1]).toMatchObject({ fill: false })
    const y = scales(config).y as {
      min: number
      max: number
      ticks: { stepSize: number; callback: (v: number) => string }
    }
    expect(y).toMatchObject({ min: 0, max: 2, ticks: { stepSize: 1 } })
    expect([0, 1, 2].map((v) => y.ticks.callback(v))).toEqual(['0', '10', '100'])
  })

  it('writes out the values they have, with the line format or the chart one', () => {
    const describe = (options: Parameters<typeof timeChart>[1], line: number, at: number) =>
      timeChart(source(), options).data.datasets[line]!.describe!(at)
    const format = (v: number) => `${v} q`
    expect([describe({ format }, 0, 2), describe({ format }, 1, 2)]).toEqual(['99 ms', '9 q'])
    // Not what they are drawn at: a gap counted as 0 in a stack, a value on a log scale.
    expect(describe({ stacked: true }, 0, 1)).toBe('–')
    expect(describe({ logarithmic: true, format }, 1, 1)).toBe('4 q')
  })
})

describe('timeChart, live', () => {
  it('scrolls with the clock over its span, new values not stopping it', () => {
    const config = timeChart(source(), {
      live: { seconds: 3600, delay: 0, frameRate: 1, paused: false },
    })
    expect(config.updateMode).toBe('quiet')
    expect(config.data.labels).toEqual([])
    expect(scales(config).x).toMatchObject({
      type: 'realtime',
      realtime: { duration: 3_600_000, delay: 0, frameRate: 1, pause: false, ttl: Infinity },
    })
  })

  it('stands still when paused, and is a plain time axis when not live', () => {
    const paused = timeChart(source(), { live: { seconds: 60, delay: 0, paused: true } })
    expect(scales(paused).x).toMatchObject({ realtime: { pause: true } })
    expect(timeChart(source())).not.toHaveProperty('updateMode')
  })
})

describe('logSteps', () => {
  it('is about four whole powers of ten, at least one', () => {
    expect(logSteps(0)).toEqual({ max: 1, interval: 1 })
    expect(logSteps(3.2)).toEqual({ max: 4, interval: 1 })
    expect(logSteps(9.5)).toEqual({ max: 12, interval: 3 })
  })
})
