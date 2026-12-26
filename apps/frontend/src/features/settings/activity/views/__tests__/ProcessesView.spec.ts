import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import activityFixture from '@/tests/fixtures/settings/diagnostics-activity-get_activity.json'
import { getJson } from '@/lib/api'
import ProcessesView from '../ProcessesView.vue'
import ProcessesActions from '../../components/ProcessesActions.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

/** The tab with its buttons, which its page's frame shows next to the tabs. */
const Tab = defineComponent({ render: () => [h(ProcessesActions), h(ProcessesView)] })

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/activity/processes')
  const wrapper = mount(Tab, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(activityFixture)
})

describe('ProcessesView', () => {
  it('shows the summary lines of top and one row per thread', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('caption').text()).toBe('Processes')
    expect(wrapper.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'PID',
      'User',
      'CPU',
      'Command',
    ])
    expect(wrapper.get('pre').text()).toBe(activityFixture.headers.join('\n'))
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(298)
    expect(rows[0]!.findAll('th, td').map((c) => c.text())).toEqual([
      '11',
      'root',
      '98.20%',
      '[idle]',
    ])
    expect(rows[0]!.get('a').attributes('href')).toBe('/settings/activity/processes/edit/100003')
  })

  it('gives threads of one process their own rows and links', async () => {
    const wrapper = await mountView()
    const hrefs = wrapper
      .findAll('tbody tr')
      .filter((tr) => tr.get('th').text() === '12')
      .map((tr) => tr.get('a').attributes('href'))
    expect(hrefs.length).toBeGreaterThan(1)
    expect(new Set(hrefs).size).toBe(hrefs.length)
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

  it('Refresh reads again and keeps the rows and the summary while it loads', async () => {
    const wrapper = await mountView()
    let answer: (value: unknown) => void = () => undefined
    vi.mocked(getJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Refresh')!
      .trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(298)
    expect(wrapper.get('pre').text()).toContain('last pid')
    answer({ headers: ['fresh'], details: activityFixture.details.slice(0, 2) })
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(wrapper.get('pre').text()).toBe('fresh')
  })

  it('says so when there are no processes', async () => {
    vi.mocked(getJson).mockResolvedValue({ headers: [], details: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('The firewall reported no processes.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('does not say there are none when they could not be read', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('The firewall reported no processes.')
    expect(errors().join(' ')).toContain('Could not load the processes.')
  })

  it('shows the text of the firewall as text', async () => {
    vi.mocked(getJson).mockResolvedValue({
      headers: ['<b>x</b>'],
      details: [{ THR: '1', PID: '', COMMAND: '<img src=x>' }],
    })
    const wrapper = await mountView()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('pre b').exists()).toBe(false)
    expect(wrapper.get('tbody th').text()).toBe('–')
    expect(wrapper.get('tbody').text()).toContain('<img src=x>')
  })
})
