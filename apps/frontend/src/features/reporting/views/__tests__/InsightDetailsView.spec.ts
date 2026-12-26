import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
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
  it.each([
    [403, 'The API key lacks the privilege for this action.'],
    [500, 'The firewall reported an error (HTTP 500).'],
  ])(
    'says in place of the total and of the flows why they did not load (%i)',
    async (status, why) => {
      const { wrapper, list } = await mountView()
      list.rows = [flow]
      list.loading = false
      vi.mocked(getJson).mockRejectedValue(httpError(status))
      await list.load()
      await flushPromises()
      expect(wrapper.find('dl').exists()).toBe(false)
      expect(wrapper.get('table').isVisible()).toBe(false)
      expect(shownErrors(wrapper)).toEqual([
        `Could not load the flows. ${why}`,
        `Could not load the flows. ${why}`,
      ])
    }
  )
})
