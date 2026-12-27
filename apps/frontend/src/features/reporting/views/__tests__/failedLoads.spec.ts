import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import { getJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
import ChartFrame from '@/features/app/components/charts/ChartFrame.vue'
import { useHealthGraphStore } from '../../stores/healthGraph'
import { useHealthReportsStore } from '../../stores/healthReports'
import { useTrafficStore } from '../../stores/traffic'
import HealthGraphsView from '../HealthGraphsView.vue'
import TopTalkersView from '../TopTalkersView.vue'
import TrafficGraphView from '../TrafficGraphView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const failed = [text('Could not load it.')]
const pending = () => new Promise<never>(() => {})

beforeEach(() => {
  setActivePinia(createPinia())
  // The state is set by each test: nothing answers.
  vi.mocked(getJson).mockReset().mockImplementation(pending)
})

async function mountView(view: Parameters<typeof mount>[0]) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/reporting')
  const wrapper = mount(view, {
    global: { plugins: [router], stubs: { ChartFrame: true } },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountView>>
/** What each chart is told to show. */
const charts = (wrapper: Wrapper) =>
  wrapper.findAllComponents(ChartFrame).map((chart) => {
    const { error, config } = chart.props()
    return error ? 'error' : config === undefined ? 'waiting' : config ? 'chart' : 'empty'
  })
const alerts = (wrapper: Wrapper) =>
  wrapper.findAll('.v-alert[role=alert]').map((alert) => alert.text())

describe('TrafficGraphView', () => {
  it('says in the charts of the hosts that they were not measured, until a poll works', async () => {
    const store = useTrafficStore()
    store.rates = [{ time: Date.now(), interfaceId: 'lan', in: 1, out: 1 }]
    store.isLoaded = true
    store.hostsLoaded = true
    const wrapper = await mountView(TrafficGraphView)
    expect(charts(wrapper)).toEqual(['chart', 'chart', 'chart', 'chart'])
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await store.pollHosts(['lan'])
    await flushPromises()
    expect(charts(wrapper)).toEqual(['chart', 'chart', 'error', 'error'])
    vi.mocked(getJson).mockResolvedValue({ lan: { status: 'ok', records: [] } })
    await store.pollHosts(['lan'])
    await flushPromises()
    expect(charts(wrapper)).toEqual(['chart', 'chart', 'chart', 'chart'])
  })

  it('keeps the charts of measured hosts when the rates did not load', async () => {
    const store = useTrafficStore()
    store.isLoaded = true
    store.hostsLoaded = true
    store.error = failed
    expect(charts(await mountView(TrafficGraphView))).toEqual(['error', 'error', 'chart', 'chart'])
  })

  it('does not wait for hosts while the interfaces to measure did not load', async () => {
    useTrafficStore().error = failed
    expect(charts(await mountView(TrafficGraphView))).toEqual(['error', 'error', 'error', 'error'])
  })
})

describe('TopTalkersView', () => {
  it('leaves out the error of the rates, which are not polled here once loaded', async () => {
    const { errors } = recordToasts()
    const store = useTrafficStore()
    store.isLoaded = true
    store.error = failed
    await mountView(TopTalkersView)
    expect(errors()).toEqual([])
  })

  it('says that the interfaces to measure did not load', async () => {
    useTrafficStore().error = failed
    const wrapper = await mountView(TopTalkersView)
    expect(shownErrors(wrapper)).toEqual(['Could not load it.'])
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
  })
})

describe('HealthGraphsView', () => {
  it('has one frame that waits, without a title, until there are charts', async () => {
    const store = useHealthGraphStore()
    const wrapper = await mountView(HealthGraphsView)
    expect(charts(wrapper)).toEqual(['waiting'])
    expect(wrapper.getComponent(ChartFrame).props('title')).toBeNull()
    store.graph.data = {
      category: store.category,
      subject: store.subject,
      charts: [{ label: '', times: [], series: [] }],
    }
    await flushPromises()
    expect(charts(wrapper)).toEqual(['empty'])
  })

  it('turns to one notice when the graph fails, also from the start, and back', async () => {
    const store = useHealthGraphStore()
    store.graph.data = {
      category: store.category,
      subject: store.subject,
      charts: [{ label: '', times: [1000], series: [{ name: 'in', unit: '', values: [1] }] }],
    }
    const wrapper = await mountView(HealthGraphsView)
    expect(charts(wrapper)).toEqual(['chart'])
    store.graph.error = failed
    await flushPromises()
    expect(charts(wrapper)).toEqual(['error'])
    store.graph.error = null
    await flushPromises()
    expect(charts(wrapper)).toEqual(['chart'])
    store.graph.data = null
    store.graph.error = failed
    await flushPromises()
    expect(charts(wrapper)).toEqual(['error'])
  })

  it('says why the reports did not load in place of the filters and charts', async () => {
    const reports = useHealthReportsStore()
    const wrapper = await mountView(HealthGraphsView)
    reports.list.error = failed
    await flushPromises()
    expect(alerts(wrapper)).toEqual(['Could not load it.'])
    expect(wrapper.findComponent(ChartFrame).isVisible()).toBe(false)
  })
})
