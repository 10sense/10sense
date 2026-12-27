import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { useStaticRoutesStore } from '../../stores/staticRoutes'
import RoutesListView from '../RoutesListView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const routeSearch = {
  rows: [
    {
      uuid: 'r1',
      network: '10.0.0.0/8',
      gateway: 'WAN_GW',
      '%gateway': 'WAN_GW - 10.0.0.1',
      descr: 'lab',
      enabled: '1',
    },
    { uuid: 'r2', network: '192.168.0.0/16', gateway: 'LAN_GW', descr: null, enabled: '0' },
  ],
}

async function mountList() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/routing/routes')
  const wrapper = mount(RoutesListView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

const button = (label: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!
const rowOf = (text: string) =>
  [...document.body.querySelectorAll<HTMLElement>('tbody tr')].find((tr) =>
    tr.textContent?.includes(text)
  )!

const checkbox = (row: HTMLElement) => row.querySelector<HTMLInputElement>('input[type=checkbox]')!

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(routeSearch)
})

describe('RoutesListView', () => {
  it('lists the routes, faded when disabled, each linked to its drawer', async () => {
    const { router } = await mountList()
    expect(rowOf('192.168.0.0/16').classList).toContain('text-medium-emphasis')
    expect(rowOf('10.0.0.0/8').textContent).toContain('WAN_GW - 10.0.0.1')
    rowOf('10.0.0.0/8').querySelector('a')!.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/routing/routes/static/edit/r1')
  })

  it('chooses routes with their checkbox, and offers the actions while any is chosen', async () => {
    const { router } = await mountList()
    expect(button('Remove')).toBeUndefined()
    checkbox(rowOf('10.0.0.0/8')).click()
    await flushPromises()
    expect(document.body.querySelector('section')!.textContent).toContain('1 selected')
    expect(button('Remove')).toBeDefined()
    expect(router.currentRoute.value.path).toBe('/routing/routes')
  })

  it('enables the chosen routes when all of them are disabled', async () => {
    await mountList()
    const store = useStaticRoutesStore()
    const run = vi.spyOn(store.toggle, 'run').mockResolvedValue(true)
    checkbox(rowOf('192.168.0.0/16')).click()
    await flushPromises()
    expect(button('Disable').disabled).toBe(true)
    button('Enable').click()
    expect(run).toHaveBeenCalledExactlyOnceWith(['r2'], true)
  })

  it('selects every route shown with select-all', async () => {
    await mountList()
    document.body.querySelector<HTMLInputElement>('thead input[type=checkbox]')!.click()
    await flushPromises()
    expect(document.body.querySelector('section')!.textContent).toContain('2 selected')
  })

  it('selects the routes on every page with select-all, not only the first', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      ...routeSearch.rows[0],
      uuid: `r${i}`,
      network: `10.${i}.0.0/16`,
    }))
    vi.mocked(getJson).mockResolvedValue({ rows })
    await mountList()
    expect(document.body.querySelectorAll('tbody tr')).toHaveLength(25)
    document.body.querySelector<HTMLInputElement>('thead input[type=checkbox]')!.click()
    await flushPromises()
    expect(document.body.querySelector('section')!.textContent).toContain('30 selected')
  })
})
