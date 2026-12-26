import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import memoryFixture from '@/tests/fixtures/settings/diagnostics-system-memory.json'
import { getJson } from '@/lib/api'
import StatisticsView from '../StatisticsView.vue'
import StatisticsActions from '../../components/StatisticsActions.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

/** The tab with its buttons, which its page's frame shows next to the tabs. */
const Tab = defineComponent({ render: () => [h(StatisticsActions), h(StatisticsView)] })

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/activity/statistics')
  const wrapper = mount(Tab, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const answer = (types: unknown[], zones: unknown[]) => ({
  vmstat: {
    'malloc-statistics': { memory: types },
    'memory-zone-statistics': { zone: zones },
  },
})

/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = (wrapper: VueWrapper) =>
  wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
const retry = (wrapper: VueWrapper) =>
  alerts(wrapper)[0]!
    .findAll('button')
    .find((b) => b.text() === 'Retry')!

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(memoryFixture)
})

describe('StatisticsView', () => {
  it('shows the totals, the memory types and the zones', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('.section-card > h2').text()).toBe('Totals')
    const totals = wrapper
      .findAll('dt')
      .map((dt) => [dt.text(), dt.element.nextElementSibling?.textContent])
    expect(totals).toEqual([
      ['Memory types', '87.26 MiB'],
      ['Memory zones', '1.59 GiB'],
    ])
    expect(wrapper.findAll('caption').map((c) => c.text())).toEqual([
      'Memory types',
      'Memory zones',
    ])
    const [types, zones] = wrapper.findAll('table')
    expect(types!.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'Memory type',
      'In use',
      'Requests',
    ])
    expect(zones!.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'Zone',
      'Item size (bytes)',
      'Limit',
      'Used',
      'Free',
      'Requests',
      'Failures',
    ])
    expect(types!.findAll('tbody tr')).toHaveLength(205)
    expect(zones!.findAll('tbody tr')).toHaveLength(209)
    expect(wrapper.findAll('h2').map((h2) => h2.text())).toContain('Memory zones')
    expect(
      types!
        .findAll('tbody tr')[1]!
        .findAll('th, td')
        .map((c) => c.text())
    ).toEqual(['CAM periph', '4', '278'])
    expect(
      zones!
        .findAll('tbody tr')[0]!
        .findAll('th, td')
        .map((c) => c.text())
    ).toEqual(['kstack_cache', '16,384', '0', '326', '58', '436,075', '0'])
  })

  it('links a type to its drawer, encoding a name with a slash; zones have no links', async () => {
    const wrapper = await mountView()
    const [types, zones] = wrapper.findAll('table')
    expect(types!.get('tbody tr a').attributes('href')).toBe(
      '/settings/activity/statistics/edit/CAM%20I%2FO%20Scheduler'
    )
    expect(zones!.find('a').exists()).toBe(false)
  })

  it('says what the totals are of', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('Kernel memory in use, in total and by type and zone.')
  })

  it('shows nothing of the totals or the zones before the first load answers', async () => {
    vi.mocked(getJson).mockReturnValue(new Promise(() => undefined))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('Totals')
    expect(wrapper.text()).not.toContain('Kernel memory in use')
    expect(wrapper.text()).not.toContain('Memory zones')
    expect(wrapper.findAll('table')).toHaveLength(1)
  })

  it('does not poll', async () => {
    vi.useFakeTimers()
    try {
      await mountView()
      await vi.advanceTimersByTimeAsync(60_000)
      expect(getJson).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('Refresh reads again and keeps the rows and totals while it loads', async () => {
    const wrapper = await mountView()
    let reply: (value: unknown) => void = () => undefined
    vi.mocked(getJson).mockReturnValue(new Promise((resolve) => (reply = resolve)))
    await wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Refresh')!
      .trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(205 + 209)
    expect(wrapper.text()).toContain('87.26 MiB')
    reply(answer([{ type: 'fresh', 'in-use': 1, 'memory-use': 1024, requests: 2, size: [] }], []))
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
    // No zones: their sentence, in place of their table.
    const tables = wrapper.findAll('table')
    expect(tables).toHaveLength(1)
    expect(tables[0]!.findAll('tbody tr')).toHaveLength(1)
    expect(wrapper.text()).toContain('1 KiB')
    expect(wrapper.text()).toContain('The firewall reported no memory zones.')
  })

  it('shows a value that is not known as missing, never NaN', async () => {
    vi.mocked(getJson).mockResolvedValue(
      answer(
        [{ type: 'odd', 'in-use': '1K', 'memory-use': 'x', requests: 3 }],
        [{ name: 'z', size: 'big', used: 1 }]
      )
    )
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('NaN')
    const [types] = wrapper.findAll('table')
    expect(types!.findAll('tbody td')[0]!.text()).toContain('Not reported')
    const totals = wrapper.findAll('dd').map((dd) => dd.text())
    expect(totals).toEqual(['–', '–'])
  })

  it('says so when the firewall lists no types', async () => {
    vi.mocked(getJson).mockResolvedValue(answer([], []))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('The firewall reported no memory types.')
    expect(wrapper.text()).toContain('The firewall reported no memory zones.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('says that they could not be read, not that there are none, and reads again on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('reported no memory')
    expect(wrapper.text()).not.toContain('Totals')
    expect(alerts(wrapper).map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load the memory statistics.'),
    ])
    expect(errors()).toEqual([])

    vi.mocked(getJson).mockResolvedValue(memoryFixture)
    await retry(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Totals')
    expect(alerts(wrapper)).toEqual([])
  })

  it('shows the text of the firewall as text', async () => {
    vi.mocked(getJson).mockResolvedValue(
      answer([{ type: '<img src=x>', 'in-use': 1, 'memory-use': 1, requests: 1, size: [] }], [])
    )
    const wrapper = await mountView()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('tbody').text()).toContain('<img src=x>')
  })
})
