import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import activityFixture from '@/tests/fixtures/settings/diagnostics-activity-get_activity.json'
import { getJson } from '@/lib/api'
import { useProcessesStore } from '../../../stores/activity/processes'
import ThreadDetail from '../ThreadDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)
vi.setConfig({ testTimeout: 30_000 })

const list = '/settings/activity/processes'

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(activityFixture)
})

async function openDrawer(id: string) {
  const store = useProcessesStore()
  await store.list.load()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: ThreadDetail, props: true },
    ],
  })
  await router.push(`${list}/edit/${id}`)
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
  return { store }
}

const drawer = () => document.querySelector<HTMLElement>('.detail-drawer')!
const terms = () =>
  [...drawer().querySelectorAll('dt')].map((dt) => [
    dt.textContent,
    dt.nextElementSibling?.textContent,
  ])

describe('ThreadDetail', () => {
  it('shows every column of the thread, titled with its command and PID', async () => {
    await openDrawer('100260')
    expect(drawer().querySelector('h1, h2, .offcanvas-title')?.textContent).toContain(
      '/usr/local/bin/php (PID 13447)'
    )
    expect(terms()).toEqual([
      ['Command', '/usr/local/bin/php'],
      ['PID', '13447'],
      ['Thread id', '100260'],
      ['User', 'root'],
      ['CPU', '0.13%'],
      ['CPU core', '0'],
      ['CPU time', '3:10'],
      ['State', 'nanslp'],
      ['Priority', '0'],
      ['Nice', '0'],
      ['Size', '84M'],
      ['Resident', '50M'],
    ])
  })

  it('opens the drawer of a thread, not of its process', async () => {
    const [a, b] = activityFixture.details.filter((r) => r.PID === '12')
    await openDrawer(b!.THR)
    expect(terms()).toContainEqual(['Thread id', b!.THR])
    expect(terms()).not.toContainEqual(['Thread id', a!.THR])
  })

  it('has Close only', async () => {
    await openDrawer('100260')
    expect([...drawer().querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual(
      expect.not.arrayContaining(['Save', 'Cancel'])
    )
    expect(drawer().textContent).toContain('Close')
  })

  it('follows a refresh', async () => {
    const { store } = await openDrawer('100260')
    const changed = structuredClone(activityFixture)
    changed.details.find((r) => r.THR === '100260')!.WCPU = '5.00%'
    vi.mocked(getJson).mockResolvedValue(changed)
    await store.list.load()
    await flushPromises()
    expect(terms()).toContainEqual(['CPU', '5.00%'])
  })

  it('says the thread is gone when a refresh no longer has it', async () => {
    const { store } = await openDrawer('100260')
    vi.mocked(getJson).mockResolvedValue({
      ...activityFixture,
      details: activityFixture.details.filter((r) => r.THR !== '100260'),
    })
    await store.list.load()
    await flushPromises()
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(drawer().querySelector('dt')).toBeNull()
  })
})
