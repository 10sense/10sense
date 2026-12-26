import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
import { useInsightDetailsStore, type Flow } from '../../stores/insightDetails'
import InsightDetailsView from '../InsightDetailsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const flow: Flow = {
  id: 'a',
  service: 'https',
  source: '192.0.2.1',
  destination: '192.0.2.2',
  interfaceDevice: 'em0',
  bytes: 2048,
  share: 1,
  lastSeen: null,
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(() => new Promise(() => {}))
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/reporting/insight/details')
  const wrapper = mount(InsightDetailsView, { global: { plugins: [router] } })
  await flushPromises()
  const { list } = useInsightDetailsStore()
  return { wrapper, list }
}

describe('InsightDetailsView', () => {
  it('keeps the total and the flows after a reload that failed', async () => {
    const { errors } = recordToasts()
    const { wrapper, list } = await mountView()
    list.rows = [flow]
    list.loading = false
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await list.load()
    await flushPromises()
    expect(errors().join()).toContain('Could not load the flows.')
    expect(wrapper.get('dl dd').text()).toBe('2 KiB')
    expect(wrapper.text()).toContain('192.0.2.1')
  })

  it('has no total, not 0, after a first load that failed', async () => {
    const { wrapper, list } = await mountView()
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await list.load()
    await flushPromises()
    expect(wrapper.get('dl dd').text()).toBe('–')
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
  })

  it('says in place of the total and of the flows that they were refused', async () => {
    const { errors } = recordToasts()
    const { wrapper, list } = await mountView()
    vi.mocked(getJson).mockRejectedValue(httpError(403))
    await list.load()
    await flushPromises()
    expect(errors()).toEqual([])
    expect(wrapper.find('dl').exists()).toBe(false)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.findAll('.v-alert[role=alert]').map((alert) => alert.text())).toEqual([
      'The API key lacks the privilege for this action.',
      'The API key lacks the privilege for this action.',
    ])
  })
})
