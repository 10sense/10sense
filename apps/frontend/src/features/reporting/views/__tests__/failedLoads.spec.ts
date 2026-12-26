import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import { getJson } from '@/lib/api'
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
const chartsFailed = (wrapper: Wrapper) =>
  wrapper.findAllComponents(ChartFrame).map((chart) => chart.props('failed'))
const alerts = (wrapper: Wrapper) =>
  wrapper.findAll('.v-alert[role=alert]').map((alert) => alert.text())

describe('TrafficGraphView', () => {
  it('keeps the charts of the rates when the hosts could not be measured', async () => {
    const store = useTrafficStore()
    store.isLoaded = true
    store.hostsError = failed
    const wrapper = await mountView(TrafficGraphView)
    expect(alerts(wrapper)).toEqual([expect.stringContaining('Could not load it.')])
    expect(chartsFailed(wrapper)).toEqual([false, false, true, true])
  })

  it('keeps the charts of measured hosts when the rates did not load', async () => {
    const store = useTrafficStore()
    store.hostsLoaded = true
    store.error = failed
    expect(chartsFailed(await mountView(TrafficGraphView))).toEqual([true, true, false, false])
  })

  it('has nothing for hosts either while the interfaces to measure did not load', async () => {
    useTrafficStore().error = failed
    expect(chartsFailed(await mountView(TrafficGraphView))).toEqual([true, true, true, true])
  })

  it('keeps Retry busy until both polls have answered', async () => {
    const store = useTrafficStore()
    store.isLoaded = true
    store.error = failed
    const answers = { rates: [] as (() => void)[], hosts: [] as (() => void)[] }
    const answer = (list: (() => void)[]) => {
      list.shift()!()
      return flushPromises()
    }
    // The error stays, so that the button does.
    const poll = (list: (() => void)[]) => () => new Promise<void>((resolve) => list.push(resolve))
    vi.spyOn(store, 'pollRates').mockImplementation(poll(answers.rates))
    vi.spyOn(store, 'pollHosts').mockImplementation(poll(answers.hosts))
    const wrapper = await mountView(TrafficGraphView)
    await answer(answers.rates)
    await answer(answers.hosts)

    const retry = () => wrapper.findAll('.v-btn').find((button) => button.text() === 'Retry')!
    const isBusy = () => retry().classes('v-btn--loading')
    expect(isBusy()).toBe(false)
    await retry().trigger('click')
    await flushPromises()
    expect(isBusy()).toBe(true)
    await answer(answers.rates)
    expect(isBusy()).toBe(true)
    await answer(answers.hosts)
    expect(isBusy()).toBe(false)
  })
})

describe('TopTalkersView', () => {
  it('leaves out the error of the rates, which are not polled here once loaded', async () => {
    const store = useTrafficStore()
    store.isLoaded = true
    store.error = failed
    const wrapper = await mountView(TopTalkersView)
    expect(alerts(wrapper)).toEqual([])
  })

  it('says that the interfaces to measure did not load', async () => {
    useTrafficStore().error = failed
    const wrapper = await mountView(TopTalkersView)
    expect(alerts(wrapper)).toEqual([expect.stringContaining('Could not load it.')])
  })
})

describe('HealthGraphsView', () => {
  it('keeps the graph when only the list of reports did not load', async () => {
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
    expect(alerts(wrapper)).toEqual([expect.stringContaining('Could not load it.')])
    expect(chartsFailed(wrapper)).toEqual([false])
    reports.list.error = null
    store.graph.error = failed
    await flushPromises()
    expect(chartsFailed(wrapper)).toEqual([true])
  })
})
