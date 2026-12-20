import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import type { ChartConfiguration } from 'chart.js'
import DonutChart from '../DonutChart.vue'

// jsdom has no canvas: the chart is a fake that keeps what it is given.
const charts = vi.hoisted(() => [] as FakeChart[])
interface FakeChart {
  config: ChartConfiguration<'doughnut'>
  data: ChartConfiguration<'doughnut'>['data']
  update: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  /** The positions of the slices hidden in the legend, as Chart.js keeps them. */
  hidden: Set<number>
  toggleDataVisibility(index: number): void
}
vi.mock('chart.js', () => {
  class Chart {
    static register = vi.fn()
    data: unknown
    options: unknown
    update = vi.fn()
    destroy = vi.fn()
    hidden = new Set<number>()
    getDataVisibility(index: number) {
      return !this.hidden.has(index)
    }
    toggleDataVisibility(index: number) {
      if (!this.hidden.delete(index)) this.hidden.add(index)
    }
    constructor(
      _: HTMLCanvasElement,
      public config: ChartConfiguration<'doughnut'>
    ) {
      this.data = config.data
      this.options = config.options
      charts.push(this as unknown as FakeChart)
    }
  }
  return { Chart, ArcElement: {}, DoughnutController: {}, Legend: {}, Tooltip: {} }
})
enableAutoUnmount(afterEach)
beforeEach(() => void charts.splice(0))

const slices = [
  { label: 'pass', value: 90 },
  { label: 'block', value: 10 },
]

describe('DonutChart', () => {
  it('draws a donut of the slices, in the data colours, the legend on the right', () => {
    const wrapper = mount(DonutChart, { props: { label: 'Actions', slices } })
    expect(wrapper.get('canvas').attributes()).toMatchObject({
      role: 'img',
      'aria-label': 'Actions',
    })
    const [chart] = charts
    expect(chart?.config.type).toBe('doughnut')
    expect(chart?.config.data.labels).toEqual(['pass', 'block'])
    const [dataset] = chart!.config.data.datasets
    expect(dataset?.data).toEqual([90, 10])
    expect(dataset?.backgroundColor).toEqual([
      expect.stringMatching(/^#[0-9a-f]{6}$/i),
      expect.stringMatching(/^#[0-9a-f]{6}$/i),
    ])
    expect(chart?.config.options).toMatchObject({
      cutout: '35%',
      plugins: { legend: { position: 'right' } },
    })
    expect(chart?.config.plugins?.map((plugin) => plugin.id)).toEqual(['shareLabels'])
  })

  it('moves to new numbers, and is destroyed with the component', async () => {
    const wrapper = mount(DonutChart, { props: { label: 'Actions', slices } })
    const [chart] = charts
    await wrapper.setProps({ slices: [{ label: 'pass', value: 5 }] })
    expect(chart?.data.labels).toEqual(['pass'])
    expect(chart?.data.datasets[0]?.data).toEqual([5])
    expect(chart?.update).toHaveBeenCalledOnce()
    wrapper.unmount()
    expect(chart?.destroy).toHaveBeenCalledOnce()
  })

  it('keeps a slice hidden in the legend by its label, not its place', async () => {
    const wrapper = mount(DonutChart, { props: { label: 'Actions', slices } })
    const [chart] = charts
    chart!.toggleDataVisibility(1) // block
    await wrapper.setProps({ slices: [...slices].reverse() })
    expect([...chart!.hidden]).toEqual([0])
    await wrapper.setProps({
      slices: [
        { label: 'vtnet0', value: 1 },
        { label: 'vtnet1', value: 2 },
      ],
    })
    expect(chart!.hidden.size).toBe(0)
  })
})
