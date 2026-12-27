import { afterEach, describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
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
    expect(props.options).toMatchObject(config.options)
    expect(props.datasetIdKey).toBe('id')
    expect(props.data.datasets[0]).toMatchObject({
      id: '0',
      borderColor: expect.stringMatching(/^#/),
    })
    expect(chart(wrapper).attributes()).toMatchObject({ role: 'img', 'aria-label': 'Traffic in' })
  })

  it('keeps the plot as wide for its height as it is told, wide by default', async () => {
    const wrapper = mountFrame()
    expect(chart(wrapper).props('options')).toMatchObject({
      ...config.options,
      maintainAspectRatio: true,
      aspectRatio: 13 / 4,
    })

    await wrapper.setProps({ ratio: 2 })
    expect(chart(wrapper).props('options')).toMatchObject({ aspectRatio: 2 })
    await wrapper.setProps({ config: undefined })
    expect(wrapper.findComponent(PlotPlaceholder).props('ratio')).toBe(2)
  })

  it('passes the update mode of a live chart', () => {
    const wrapper = mountFrame({ config: { ...config, updateMode: 'quiet' } })
    expect(chart(wrapper).props('updateMode')).toBe('quiet')
  })

  it('pictures a plot while there is no chart yet, whatever loads, and says it is busy', () => {
    const wrapper = mountFrame({ config: undefined })
    expect(chart(wrapper).exists()).toBe(false)
    expect(wrapper.findComponent(PlotPlaceholder).props()).toEqual({
      ratio: 13 / 4,
      type: 'line',
      still: false,
    })
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')
  })

  it('pictures the kind of plot it is told', () => {
    const wrapper = mountFrame({ config: undefined, plot: 'doughnut' })
    expect(wrapper.findComponent(PlotPlaceholder).props('type')).toBe('doughnut')
  })

  it('says there is no data', () => {
    const wrapper = mountFrame({ config: null })
    expect(chart(wrapper).exists()).toBe(false)
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(false)
    expect(wrapper.text()).toContain('No data.')
    expect(wrapper.get('section').attributes('aria-busy')).toBeUndefined()
  })

  it('pictures a plot again while a load may bring data where there was none', async () => {
    const wrapper = mountFrame({ config: null, loading: true })
    expect(wrapper.text()).not.toContain('No data.')
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(true)

    await wrapper.setProps({ loading: false })
    expect(wrapper.text()).toContain('No data.')
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(false)
  })

  it('fades the chart while it loads again', async () => {
    const wrapper = mountFrame()
    expect(wrapper.find('.reloading').exists()).toBe(false)
    expect(wrapper.get('section').attributes('aria-busy')).toBeUndefined()

    await wrapper.setProps({ loading: true })
    expect(chart(wrapper).exists()).toBe(true)
    expect(wrapper.find('.reloading').exists()).toBe(true)
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')
  })

  it('says over the chart, which stays, why a load failed, until one works', async () => {
    const wrapper = mountFrame()
    const drawn = chart(wrapper).element
    await wrapper.setProps({ error: [text('Could not load it.')] })
    expect(wrapper.get('h2').text()).toBe('Traffic in')
    expect(wrapper.get('.v-overlay [role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(chart(wrapper).element).toBe(drawn)
    await wrapper.setProps({ error: null })
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(chart(wrapper).element).toBe(drawn)
  })

  it('says it over a picture that is still, and waits for nothing, when the first load failed', () => {
    const wrapper = mountFrame({ config: undefined, error: [text('Could not load it.')] })
    expect(wrapper.get('.v-overlay [role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.findComponent(PlotPlaceholder).props('still')).toBe(true)
    expect(wrapper.get('section').attributes('aria-busy')).toBeUndefined()
  })

  it('says it in place of the note that there is no data, which has no room under it', () => {
    const wrapper = mountFrame({ config: null, error: [text('Could not load it.')] })
    expect(wrapper.get('[role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.find('.v-overlay').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('No data.')
  })

  it('has a placeholder that says it loads for a title that is not known yet', async () => {
    const wrapper = mountFrame({ title: null, config: undefined })
    const title = wrapper.get('h2 .v-skeleton-loader')
    expect(title.attributes('aria-label')).toBe('Loading...')

    await wrapper.setProps({ title: 'Traffic in' })
    expect(wrapper.find('h2 .v-skeleton-loader').exists()).toBe(false)
    expect(wrapper.get('h2').text()).toBe('Traffic in')
  })
})
