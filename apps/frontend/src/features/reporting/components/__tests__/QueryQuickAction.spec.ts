import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
import { useUnboundQueriesStore } from '../../stores/unboundQueries'
import QueryQuickAction from '../QueryQuickAction.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const policy = {
  enabled: '1',
  description: 'Home',
  source_nets: '',
  allowlists: '',
  blocklists: '',
}
/** What the policies load answers: a value, or an error to fail with. */
let policies: () => Promise<unknown>

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/unbound/overview/search_queries'
        ? {
            rows: [
              { time: 1_800_000_000, client: '192.0.2.10', domain: 'example.com.', status: 0 },
            ],
          }
        : policies()
    )
})

async function show() {
  const store = useUnboundQueriesStore()
  await store.list.load()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const wrapper = mount(QueryQuickAction, {
    props: { query: store.list.rows[0]! },
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

describe('QueryQuickAction', () => {
  it('shows a placeholder only while the policies load', async () => {
    let answer!: (value: unknown) => void
    policies = () => new Promise((resolve) => (answer = resolve))
    const wrapper = await show()
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    answer({ a: policy })
    await flushPromises()
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
    expect(wrapper.text()).toContain('Home')
  })

  it('says that there is no policy only when the firewall has none', async () => {
    policies = async () => ({})
    expect((await show()).find('a[href="/services/unbound/blocklists"]').exists()).toBe(true)
  })

  it('says a refusal in place, without a toast', async () => {
    const { errors } = recordToasts()
    policies = () => Promise.reject(httpError(403))
    const wrapper = await show()
    expect(wrapper.find('.v-alert[role=alert]').text()).toContain('lacks the privilege')
    expect(wrapper.find('a').exists()).toBe(false)
    expect(errors()).toEqual([])
  })

  it('reports another failure as a toast, and shows nothing in place', async () => {
    const { errors } = recordToasts()
    policies = () => Promise.reject(httpError(500))
    const wrapper = await show()
    expect(errors()).toHaveLength(1)
    expect(wrapper.find('.v-alert[role=alert]').exists()).toBe(false)
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
