import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import { getJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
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
const refused = failure(httpError(403), text('Could not load it.'))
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
/** What each chart is told: "denied", "loading", or whether it is empty (null: not known). */
const charts = (wrapper: Wrapper) =>
  wrapper.findAllComponents(ChartFrame).map((chart) => {
    const { denied, loading, empty } = chart.props()
    return denied ? 'denied' : loading ? 'loading' : empty
  })
const alerts = (wrapper: Wrapper) =>
  wrapper.findAll('.v-alert[role=alert]').map((alert) => alert.text())

describe('TrafficGraphView', () => {
  it('reports hosts that could not be measured in a toast, and leaves their charts blank', async () => {
    const { errors } = recordToasts()
    const store = useTrafficStore()
    store.isLoaded = true
    store.hostsError = failed
    const wrapper = await mountView(TrafficGraphView)
    expect(errors()).toEqual(['Could not load it.'])
    expect(alerts(wrapper)).toEqual([])
    expect(charts(wrapper)).toEqual(['loading', 'loading', null, null])
  })

  it('keeps the charts of measured hosts when the rates did not load', async () => {
    const store = useTrafficStore()
    store.hostsLoaded = true
    store.error = failed
    expect(charts(await mountView(TrafficGraphView))).toEqual([null, null, false, false])
  })

  it('does not wait for hosts while the interfaces to measure did not load', async () => {
    useTrafficStore().error = failed
    expect(charts(await mountView(TrafficGraphView))).toEqual([null, null, null, null])
  })

  it('says in the charts of the hosts that they were refused, and draws the rates', async () => {
    const { errors } = recordToasts()
    const store = useTrafficStore()
    store.rates = [{ time: Date.now(), interfaceId: 'lan', in: 1, out: 1 }]
    store.hostsError = refused
    const wrapper = await mountView(TrafficGraphView)
    expect(errors()).toEqual([])
    expect(charts(wrapper)).toEqual([false, false, 'denied', 'denied'])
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
    const { errors } = recordToasts()
    useTrafficStore().error = failed
    const wrapper = await mountView(TopTalkersView)
    expect(errors()).toEqual(['Could not load it.'])
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
  })
})

describe('HealthGraphsView', () => {
  it('keeps the graph after any failure but a refusal', async () => {
    const { errors } = recordToasts()
    const reports = useHealthReportsStore()
    const store = useHealthGraphStore()
    store.graph.data = {
      category: store.category,
      subject: store.subject,
      charts: [{ label: '', times: [1000], series: [{ name: 'in', unit: '', values: [1] }] }],
    }
    const wrapper = await mountView(HealthGraphsView)
    reports.list.error = failed
    await flushPromises()
    expect(errors()).toEqual(['Could not load it.'])
    expect(charts(wrapper)).toEqual([false])
    reports.list.error = null
    store.graph.error = failed
    await flushPromises()
    expect(charts(wrapper)).toEqual([false])
    Object.assign(store.graph, { denied: true })
    await flushPromises()
    expect(charts(wrapper)).toEqual(['denied'])
    // Refused from the start: there is no chart yet to say it in.
    store.graph.data = null
    await flushPromises()
    expect(charts(wrapper)).toEqual(['denied'])
  })
})
