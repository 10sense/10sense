import { afterEach, describe, expect, it } from 'vitest'
import { computed } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { tabLoadFailedKey } from '@/features/app/components/apiNotice'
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
    const wrapper = mountChart({ bars: [], loading: true })
    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(5)
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ bars })
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
    expect(wrapper.find('ol.opacity-50').exists()).toBe(true)
  })

  it('does not say "no data" for bars that did not load: its own, or else the tab’s', () => {
    const inFailedTab = { provide: { [tabLoadFailedKey as symbol]: computed(() => true) } }
    const mountIn = (failed?: boolean) =>
      mount(BarChart, {
        props: { title: 'Ports', bars: [], format, failed },
        global: inFailedTab,
      })
    expect(mountChart({ bars: [], failed: true }).text()).toBe('Ports')
    expect(mountIn().text()).toBe('Ports')
    // Its own source answered, whatever else in the tab did not.
    expect(mountIn(false).text()).toContain('No data.')
  })

  it('says there is no data', () => {
    const wrapper = mountChart({ bars: [] })
    expect(wrapper.text()).toContain('No data.')
  })
})
