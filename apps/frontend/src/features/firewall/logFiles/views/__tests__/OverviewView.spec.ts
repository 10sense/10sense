import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import PlotPlaceholder from '@/features/app/components/charts/PlotPlaceholder.vue'
import { useLogOverviewStore } from '../../stores/overview'
import OverviewView from '../OverviewView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

const answers: Record<string, unknown> = {
  action: [
    { label: 'pass', value: 4903 },
    { label: 'block', value: 97 },
  ],
  src: [
    { label: '192.0.2.1', value: 7 },
    { label: 'other', value: 3 },
  ],
  // A port comes as a number.
  dstport: [
    { label: 443, value: 80 },
    { label: 'other', value: 20 },
  ],
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (_, __, query) => answers[query!.group_by!] ?? [])
})

async function mountView(path = '/firewall/log-files/overview') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(OverviewView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router], stubs: { ChartView: true } },
  })
  await flushPromises()
  return { wrapper, router }
}

const rows = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((cell) => cell.text()))

describe('OverviewView', () => {
  it('counts the filter log by action at first, as a donut and a table', async () => {
    const { wrapper } = await mountView()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/stats', undefined, {
      group_by: 'action',
    })
    const chart = wrapper.getComponent(ChartView)
    expect(chart.props('label')).toBe('Actions in the newest filter log entries')
    expect(chart.props('config')).toMatchObject({
      type: 'doughnut',
      data: {
        labels: ['pass', 'block'],
        datasets: [{ label: 'Actions', data: [4903, 97] }],
      },
    })
    expect(wrapper.get('thead').text()).toBe('Actions#')
    expect(rows(wrapper)).toEqual([
      ['pass', '4,903'],
      ['block', '97'],
    ])
  })

  it('pictures a donut until the first counts are there', async () => {
    let answer!: (counts: unknown) => void
    vi.mocked(getJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { wrapper } = await mountView()
    expect(wrapper.getComponent(PlotPlaceholder).props('type')).toBe('doughnut')
    expect(wrapper.find('table').exists()).toBe(false)

    answer(answers.action)
    await flushPromises()
    expect(wrapper.findComponent(PlotPlaceholder).exists()).toBe(false)
    expect(wrapper.findComponent(ChartView).exists()).toBe(true)
    expect(rows(wrapper)).toHaveLength(2)
  })

  it('counts by the tab chosen, which the URL keeps', async () => {
    const { wrapper, router } = await mountView()
    expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).toEqual([
      'Actions',
      'Interfaces',
      'Protocols',
      'Source IPs',
      'Destination IPs',
      'Source ports',
      'Destination ports',
    ])
    await wrapper.findAll('[role="tab"]')[6]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.group).toBe('dstport')
    expect(rows(wrapper)).toEqual([
      ['443', '80'],
      ['other', '20'],
    ])

    const again = await mountView('/firewall/log-files/overview?group=dstport')
    expect(again.wrapper.get('thead').text()).toBe('Destination ports#')
  })

  it('marks what is counted as an address only when it is one', async () => {
    const sources = await mountView('/firewall/log-files/overview?group=src')
    const codes = sources.wrapper.findAll('tbody code')
    expect(codes.map((code) => code.text())).toEqual(['192.0.2.1'])
    const ports = await mountView('/firewall/log-files/overview?group=dstport')
    expect(ports.wrapper.find('tbody code').exists()).toBe(false)
  })

  it('says so when the log is empty, and not when it failed', async () => {
    const { wrapper } = await mountView('/firewall/log-files/overview?group=interface')
    expect(wrapper.text()).toContain('The filter log has no entries yet.')
    expect(wrapper.findComponent(ChartView).exists()).toBe(false)

    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const failed = await mountView('/firewall/log-files/overview?group=src')
    expect(useLogOverviewStore().counts.error?.[0]).toEqual({
      key: 'firewall.log_files.overview.errors.load',
    })
    expect(failed.wrapper.text()).not.toContain('no entries')
  })
})
