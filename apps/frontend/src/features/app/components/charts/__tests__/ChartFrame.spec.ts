import { afterEach, describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import type { ChartConfig } from '../chartjs'
import ChartFrame from '../ChartFrame.vue'
import PlotPlaceholder from '../PlotPlaceholder.vue'

// jsdom has no canvas: `Chart` is a stub that keeps its props.
vi.mock('../chartjs', () => ({}))
vi.mock('vue-chartjs', () => ({
  Chart: defineComponent({
    name: 'VueChart',
    props: ['type', 'data', 'options', 'updateMode', 'datasetIdKey'],
    setup: () => () => h('canvas'),
  }),
}))
enableAutoUnmount(afterEach)

const config: ChartConfig = {
  type: 'line',
  data: { datasets: [{ label: 'LAN', colorSlot: 1, data: [1, 2] }] },
  options: { plugins: { legend: { display: false } } },
}

const mountFrame = (props: Partial<InstanceType<typeof ChartFrame>['$props']> = {}) =>
  mount(ChartFrame, { props: { title: 'Traffic in', config, ...props } })
const chart = (wrapper: ReturnType<typeof mountFrame>) =>
  wrapper.findComponent({ name: 'VueChart' })

describe('ChartFrame', () => {
  it('draws the configuration with the datasets in their colour slots', () => {
    const wrapper = mountFrame()
    expect(wrapper.get('h2').text()).toBe('Traffic in')
    const props = chart(wrapper).props()
    expect(props.type).toBe('line')
    expect(props.options).toBe(config.options)
    expect(props.datasetIdKey).toBe('id')
    expect(props.data.datasets[0]).toMatchObject({
      id: '0',
      borderColor: expect.stringMatching(/^#/),
    })
    expect(chart(wrapper).attributes()).toMatchObject({ role: 'img', 'aria-label': 'Traffic in' })
  })

  it('passes the update mode of a live chart', () => {
    const wrapper = mountFrame({ config: { ...config, updateMode: 'quiet' } })
    expect(chart(wrapper).props('updateMode')).toBe('quiet')
  })

  it('shows a placeholder until there is data, then fades the chart while it loads', async () => {
    const wrapper = mountFrame({ loading: true, empty: true })
    expect(chart(wrapper).exists()).toBe(false)
    expect(wrapper.findComponent(PlotPlaceholder).props()).toMatchObject({
      height: 220,
      dots: false,
    })
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ empty: false })
    expect(chart(wrapper).exists()).toBe(true)
    expect(wrapper.find('.reloading').exists()).toBe(true)
  })

  it('pictures dots for dots, and a box for a chart without a plot', async () => {
    const wrapper = mountFrame({
      config: { ...config, type: 'scatter' },
      loading: true,
      empty: true,
    })
    expect(wrapper.findComponent(PlotPlaceholder).props('dots')).toBe(true)

    await wrapper.setProps({ config: { ...config, type: 'doughnut' } })
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(false)
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
  })

  it('says there is no data', () => {
    const wrapper = mountFrame({ empty: true })
    expect(chart(wrapper).exists()).toBe(false)
    expect(wrapper.text()).toContain('No data.')
  })

  it('has only its title after a first load that failed: no plot, placeholder or "no data"', () => {
    const wrapper = mountFrame({ empty: null })
    expect(wrapper.text()).toBe('Traffic in')
    expect(chart(wrapper).exists()).toBe(false)
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(false)
  })

  it('turns to the reason when a load fails, and back to the chart when one works', async () => {
    const wrapper = mountFrame()
    expect(chart(wrapper).exists()).toBe(true)
    await wrapper.setProps({ error: [text('Could not load it.')] })
    expect(wrapper.get('h2').text()).toBe('Traffic in')
    expect(wrapper.get('[role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(chart(wrapper).exists()).toBe(false)
    await wrapper.setProps({ error: null })
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(chart(wrapper).exists()).toBe(true)
  })

  it('has a placeholder for a title that is not there yet, and needs no chart for it', () => {
    const wrapper = mountFrame({ title: '', config: undefined, loading: true, empty: true })
    expect(wrapper.get('h2').find('.v-skeleton-loader').exists()).toBe(true)
    expect(wrapper.findComponent(PlotPlaceholder).props('dots')).toBe(false)
  })
})
