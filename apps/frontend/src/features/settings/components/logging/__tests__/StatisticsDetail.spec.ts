import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import statsFixture from '@/tests/fixtures/settings/syslog-service-stats.json'
import { postSearch } from '@/lib/api'
import { useSyslogStatisticsStore } from '../../../stores/logging/statistics'
import StatisticsDetail from '../StatisticsDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)
vi.setConfig({ testTimeout: 30_000 })

const list = '/settings/logging/statistics'

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset().mockResolvedValue(statsFixture)
})

async function openDrawer(sourceId: string) {
  const store = useSyslogStatisticsStore()
  await store.list.load()
  const id = store.list.rows.find((o) => o.sourceId === sourceId)!.id
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: StatisticsDetail, props: true },
    ],
  })
  await router.push(`${list}/edit/${encodeURIComponent(id)}`)
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
  return { store, router, id }
}

const drawer = () => document.querySelector<HTMLElement>('.detail-drawer')!
const terms = () =>
  [...drawer().querySelectorAll('dt')].map((dt) => [
    dt.textContent,
    dt.nextElementSibling?.textContent,
  ])

describe('StatisticsDetail', () => {
  it('shows the object and every counter of it, with the firewall counter names verbatim', async () => {
    await openDrawer('d_local_lockout_auth#0')
    const headings = [...drawer().querySelectorAll('h2, h3, h4')].map((h) => h.textContent?.trim())
    expect(headings).toEqual(expect.arrayContaining(['Object', 'Counters']))
    expect(terms()).toEqual(
      expect.arrayContaining([
        ['Type', 'dst.program'],
        ['Source id', 'd_local_lockout_auth#0'],
        ['Instance', '/usr/local/opnsense/scripts/syslog/lockout_handler'],
        ['State', 'a'],
        ['eps_last_24h', '1'],
        ['msg_size_max', '311'],
        ['processed', new Intl.NumberFormat('en').format(116626)],
      ])
    )
    expect(drawer().textContent).not.toContain('Description')
  })

  it('has Close only', async () => {
    await openDrawer('d_local_lockout_auth#0')
    expect([...drawer().querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual(
      expect.not.arrayContaining(['Save', 'Cancel'])
    )
    expect(drawer().textContent).toContain('Close')
  })

  it('follows a refresh', async () => {
    const { store } = await openDrawer('d_local_lockout_auth#0')
    const changed = structuredClone(statsFixture)
    changed.rows.find(
      (r) => r.SourceId === 'd_local_lockout_auth#0' && r.Type === 'dropped'
    )!.Number = '7'
    vi.mocked(postSearch).mockResolvedValue(changed)
    await store.list.load()
    await flushPromises()
    expect(terms()).toContainEqual(['dropped', '7'])
  })

  it('says the object is gone when a refresh no longer has it', async () => {
    const { store } = await openDrawer('d_local_lockout_auth#0')
    vi.mocked(postSearch).mockResolvedValue({
      ...statsFixture,
      total: 1,
      rows: statsFixture.rows.filter((r) => r.SourceId === 's_all'),
    })
    await store.list.load()
    await flushPromises()
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(drawer().textContent).not.toContain('eps_last_24h')
  })
})
