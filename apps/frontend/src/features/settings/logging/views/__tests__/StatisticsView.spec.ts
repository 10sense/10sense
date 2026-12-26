import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import statsFixture from '@/tests/fixtures/settings/syslog-service-stats.json'
import { postSearch } from '@/lib/api'
import StatisticsView from '../StatisticsView.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/logging/statistics')
  const wrapper = mount(StatisticsView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const cells = (tr: { findAll(selector: string): { text(): string }[] }) =>
  tr.findAll('th, td').map((c) => c.text())

/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = (wrapper: VueWrapper) =>
  wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
const retry = (wrapper: VueWrapper) =>
  alerts(wrapper)[0]!
    .findAll('button')
    .find((b) => b.text() === 'Retry')!

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset().mockResolvedValue(statsFixture)
})

describe('StatisticsView', () => {
  it('lists one row per object with its source, type, processed and dropped counters', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('caption').text()).toBe('Logging statistics')
    expect(wrapper.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'Source',
      'Type',
      'Processed',
      'Dropped',
    ])
    const rows = wrapper.findAll('tbody tr')
    const lockout = rows.find((tr) => tr.text().includes('d_local_lockout_auth#0'))!
    // Intl groups the digits, whatever the separator of the language.
    expect(cells(lockout)).toEqual([
      'd_local_lockout_auth#0',
      'dst.program',
      new Intl.NumberFormat('en').format(116626),
      '0',
    ])
    expect(lockout.get('a').attributes('href')).toMatch(
      /^\/settings\/logging\/statistics\/edit\/%5B%22dst\.program%22/
    )
  })

  it('shows a counter that the object lacks as missing, not as 0', async () => {
    const wrapper = await mountView()
    const host = wrapper.findAll('tbody tr').find((tr) => tr.text().includes('s_all#0'))!
    const [, processed, dropped] = host.findAll('td')
    expect(processed!.text()).toBe('280')
    expect(dropped!.text()).toContain('Not available')
    expect(dropped!.text()).not.toMatch(/\b0\b/)
  })

  it('says so when there are no statistics', async () => {
    vi.mocked(postSearch).mockResolvedValue({ total: 0, rows: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain(
      'No statistics are available. The logging service may not be running.'
    )
  })

  it('says that they could not be read, not that there are none, and reads again on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValue(new Error('down'))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('No statistics are available.')
    expect(alerts(wrapper).map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load the logging statistics.'),
    ])
    expect(errors()).toEqual([])

    vi.mocked(postSearch).mockResolvedValue(statsFixture)
    await retry(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('d_local_lockout_auth#0')
    expect(alerts(wrapper)).toEqual([])
  })

  it('Refresh reads again and keeps the rows while it loads', async () => {
    const wrapper = await mountView()
    const count = wrapper.findAll('tbody tr').length
    let answer: (value: unknown) => void = () => undefined
    vi.mocked(postSearch).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Refresh')!
      .trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(count)
    answer(statsFixture)
    await flushPromises()
    expect(postSearch).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('tbody tr')).toHaveLength(count)
  })
})
