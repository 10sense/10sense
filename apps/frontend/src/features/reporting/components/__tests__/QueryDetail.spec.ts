import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { useUnboundQueriesStore } from '../../stores/unboundQueries'
import QueryDetail from '../QueryDetail.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
})

async function labels(id: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const wrapper = mount(QueryDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper.findAllComponents(IpAddressLabel).map((label) => label.props())
}

describe('QueryDetail', () => {
  it.each([
    ['nas.lan', { name: 'address', hostname: 'nas.lan' }],
    ['192.0.2.10', { name: 'address' }],
  ])('names the client %s only when the firewall gave its name', async (client, context) => {
    const query = { time: 1_800_000_000, client, domain: 'example.com.', status: 0 }
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/unbound/overview/search_queries' ? { rows: [query] } : {}
    )
    const store = useUnboundQueriesStore()
    await store.list.load()
    const [label] = await labels(store.list.rows[0]!.id)
    expect(label?.address).toBe(client)
    expect(label?.context).toStrictEqual(context)
  })
})
