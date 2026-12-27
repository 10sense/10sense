import { afterEach, describe, expect, it } from 'vitest'
import { text } from '@shared/i18n/message'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import BarChart from '../BarChart.vue'

enableAutoUnmount(afterEach)

const format = (value: number) => `${value} B`
const bars = [
  { label: '443', value: 900 },
  { label: '53', value: 100, note: '100 (10%)' },
]

const mountChart = (props: Partial<InstanceType<typeof BarChart>['$props']> = {}) =>
  mount(BarChart, { props: { title: 'Ports', bars, format, ...props } })

describe('BarChart', () => {
  it('writes out each bar by its note, or else its value, under its title', () => {
    const wrapper = mountChart()
    expect(wrapper.get('h2').text()).toBe('Ports')
    const rows = wrapper.findAll('li')
    expect(rows.map((row) => row.text())).toEqual(['443900 B', '53100 (10%)'])
    const progress = wrapper.findAllComponents({ name: 'VProgressLinear' })
    expect(progress.map((bar) => bar.props('modelValue'))).toEqual([900, 100])
    expect(progress[0]!.props('max')).toBe(900)
  })

  it('takes labels that are more than text', () => {
    const wrapper = mount(BarChart, {
      props: { title: 'Sources', bars, format },
      slots: { label: '<template #label="{ label }"><code>{{ label }}</code></template>' },
    })
    expect(wrapper.findAll('li code').map((code) => code.text())).toEqual(['443', '53'])
  })

  it('shows placeholder bars until there are bars, then the bars dimmed', async () => {
    const wrapper = mountChart({ bars: undefined, loading: true })
    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(5)
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ bars })
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
    expect(wrapper.find('ol.reloading').exists()).toBe(true)
  })

  it('says there is no data', () => {
    const wrapper = mountChart({ bars: [] })
    expect(wrapper.text()).toContain('No data.')
  })

  it('has only its title after a first load that failed: no bars, placeholders or "no data"', () => {
    const wrapper = mountChart({ bars: undefined })
    expect(wrapper.text()).toBe('Ports')
    expect(wrapper.find('ol').exists()).toBe(false)
  })

  it('says over the bars, which stay, why the data did not load', () => {
    const wrapper = mountChart({ error: [text('Could not load it.')] })
    expect(wrapper.get('.v-overlay [role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.findAll('li')).toHaveLength(2)
  })

  it('says it over placeholder bars that are still when there are no bars', () => {
    const wrapper = mountChart({ bars: undefined, error: [text('Could not load it.')] })
    expect(wrapper.get('.v-overlay [role=alert]').text()).toBe('Could not load it.')
    expect(wrapper.findAll('.v-skeleton-loader--boilerplate')).toHaveLength(5)
  })
})
