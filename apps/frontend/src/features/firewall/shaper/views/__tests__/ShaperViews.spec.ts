import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import PipesView from '../PipesView.vue'
import ShaperRulesView from '../ShaperRulesView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const pipes = [
  {
    uuid: 'p-1',
    enabled: '1',
    number: '1',
    bandwidth: '100',
    bandwidthMetric: 'Mbit',
    '%bandwidthMetric': 'Mbit/s',
    mask: 'dst-ip',
    '%mask': 'destination',
    codel_enable: '1',
    description: 'Download',
  },
  {
    uuid: 'p-2',
    enabled: '0',
    number: '2',
    bandwidth: '10',
    bandwidthMetric: 'Mbit',
    '%bandwidthMetric': 'Mbit/s',
    mask: 'none',
    '%mask': '(none)',
    description: '',
  },
]
const rules = [
  {
    uuid: 'r-1',
    enabled: '1',
    sequence: '10',
    interface: 'wan',
    '%interface': 'WAN',
    proto: 'ip',
    '%proto': 'ip',
    source: 'any',
    source_not: '0',
    destination: '10.0.0.0/24,10.0.1.0/24',
    destination_not: '1',
    target: 'p-1',
    '%target': 'Download',
    description: 'Inbound',
  },
]

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async (path) => ({
      rows: String(path).endsWith('search_pipes') ? pipes : rules,
    }))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'Disabled', changed: true })
})

async function mountView(view: typeof PipesView, path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(view, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountView>>
const headers = (wrapper: Wrapper) => wrapper.findAll('thead th').map((th) => th.text())
const cells = (wrapper: Wrapper) =>
  wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
const buttons = (text: string) =>
  [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text)

describe('Shaper lists', () => {
  it("lists the pipes in upstream's columns, the hidden ones hidden", async () => {
    const wrapper = await mountView(PipesView, '/firewall/shaper/pipes')
    expect(wrapper.get('caption').text()).toBe('Traffic shaper pipes')
    expect(headers(wrapper)).toEqual([
      'Enabled',
      'Bandwidth',
      'Bandwidth Metric',
      'Mask',
      'Description',
    ])
    expect(cells(wrapper).map((row) => row.slice(1))).toEqual([
      ['100', 'Mbit/s', 'destination', 'Download'],
      ['10', 'Mbit/s', '(none)', '#2'],
    ])
    expect(wrapper.get('[role="rowheader"] a').attributes('href')).toBe(
      '/firewall/shaper/pipes/edit/p-1'
    )
    expect(wrapper.find('[aria-label="Import CSV"]').exists()).toBe(true)
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add pipe')
    expect(add?.attributes('href')).toBe('/firewall/shaper/pipes/create')
  })

  it('turns a pipe off by its switch', async () => {
    const wrapper = await mountView(PipesView, '/firewall/shaper/pipes')
    await wrapper.get('input[aria-label="Enable pipe Download"]').setValue(false)
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/trafficshaper/settings/toggle_pipe/{uuid}/{enabled}',
      {},
      { uuid: 'p-1', enabled: '0' }
    )
  })

  it('resets the shaper after asking', async () => {
    await mountView(PipesView, '/firewall/shaper/pipes')
    vi.mocked(postJson).mockResolvedValue({ status: 'OK' })
    buttons('Reset')[0]!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('Are you sure you want to flush and reload all?')
    expect(postJson).not.toHaveBeenCalled()
    buttons('Reset').at(-1)!.click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/trafficshaper/service/flushreload')
  })

  it('lists the rules with an inverted destination as such, and offers no CSV', async () => {
    const wrapper = await mountView(ShaperRulesView, '/firewall/shaper/rules')
    expect(headers(wrapper)).toEqual([
      'Enabled',
      'Sequence',
      'Interface',
      'Protocol',
      'Source',
      'Destination',
      'Target',
      'Description',
    ])
    expect(cells(wrapper).map((row) => row.slice(1))).toEqual([
      ['10', 'WAN', 'ip', 'any', '! 10.0.0.0/24,10.0.1.0/24', 'Download', 'Inbound'],
    ])
    expect(wrapper.find('[aria-label="Import CSV"]').exists()).toBe(false)
  })
})
