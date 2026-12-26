import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import { getJson } from '@/lib/api'
import { useInsightDetailsStore } from '../../stores/insightDetails'
import InsightDetailsView from '../InsightDetailsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(() => new Promise(() => {}))
})

it('shows no total, also not one from before, when the flows did not load', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/reporting/insight/details')
  const { list } = useInsightDetailsStore()
  const wrapper = mount(InsightDetailsView, { global: { plugins: [router] } })
  await flushPromises()
  const total = () => wrapper.get('dl dd').text()
  list.rows = [
    {
      id: 'a',
      service: 'https',
      source: '192.0.2.1',
      destination: '192.0.2.2',
      interfaceDevice: 'em0',
      bytes: 2048,
      share: 1,
      lastSeen: null,
    },
  ]
  list.loading = false
  await flushPromises()
  expect(total()).toBe('2 KiB')

  list.error = [text('Could not load the flows.')]
  await flushPromises()
  expect(total()).toBe('–')
  list.rows = []
  await flushPromises()
  expect(total()).toBe('–')
})
