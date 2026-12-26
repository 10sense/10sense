import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import memoryFixture from '@/tests/fixtures/settings/diagnostics-system-memory.json'
import { getJson } from '@/lib/api'
import { useMemoryStore } from '../../stores/memory'
import MemoryTypeDetail from '../MemoryTypeDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const list = '/settings/activity/statistics'

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(memoryFixture)
})

/** Opens the drawer from a path as the table's link writes it (the id encoded). */
async function openDrawer(id: string, load = true) {
  const store = useMemoryStore()
  if (load) await store.list.load()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: MemoryTypeDetail, props: true },
    ],
  })
  await router.push(`${list}/edit/${encodeURIComponent(id)}`)
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { store }
}

const drawer = () => document.querySelector<HTMLElement>('.route-drawer')!
const terms = () =>
  [...drawer().querySelectorAll('dt')].map((dt) => [
    dt.textContent,
    dt.nextElementSibling?.textContent,
  ])
const title = () => drawer().querySelector('h2')?.textContent

describe('MemoryTypeDetail', () => {
  it('shows every value of the type, titled with its name', async () => {
    await openDrawer('CAM periph')
    expect(title()).toContain('CAM periph')
    expect(terms()).toEqual([
      ['Memory type', 'CAM periph'],
      ['In use', '4'],
      ['Memory use', '896 byte'],
      ['Requests', '278'],
      ['Allocation sizes (bytes)', '16, 32, 64, 128, 256'],
    ])
  })

  it('opens a type whose name has a slash and spaces', async () => {
    await openDrawer('CAM I/O Scheduler')
    expect(title()).toContain('CAM I/O Scheduler')
    expect(terms()[1]).toEqual(['In use', '1'])
  })

  it('shows a type with no sizes, and a value the firewall did not give, as a dash', async () => {
    vi.mocked(getJson).mockResolvedValue({
      vmstat: {
        'malloc-statistics': {
          memory: [{ type: 'odd', 'in-use': 'x', 'memory-use': 2048, size: [] }],
        },
      },
    })
    await openDrawer('odd')
    expect(terms()).toEqual([
      ['Memory type', 'odd'],
      ['In use', '–'],
      ['Memory use', '2 KiB'],
      ['Requests', '–'],
      ['Allocation sizes (bytes)', '–'],
    ])
  })

  it('has Close only', async () => {
    await openDrawer('CAM periph')
    expect([...drawer().querySelectorAll('button')].map((b) => b.textContent?.trim())).toContain(
      'Close'
    )
    expect(drawer().querySelector('button[type=submit], input, textarea, select')).toBeNull()
  })

  it('follows a refresh', async () => {
    const { store } = await openDrawer('CAM periph')
    vi.mocked(getJson).mockResolvedValue({
      vmstat: {
        'malloc-statistics': {
          memory: [{ type: 'CAM periph', 'in-use': 99, 'memory-use': 1, requests: 1, size: [] }],
        },
      },
    })
    await store.list.load()
    await flushPromises()
    expect(terms()[1]).toEqual(['In use', '99'])
  })

  it('says so when the type is no longer listed', async () => {
    const { store } = await openDrawer('CAM periph')
    vi.mocked(getJson).mockResolvedValue({
      vmstat: { 'malloc-statistics': { memory: [] } },
    })
    await store.list.load()
    await flushPromises()
    expect(drawer().querySelector('dl')).toBeNull()
    expect(drawer().textContent).toContain('CAM periph')
    // Not a failure: a status, not an alert.
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(drawer().querySelector('[role=alert]')).toBeNull()
  })

  it('says that the type could not be loaded when the list failed, and leaves the reason to the page behind', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await openDrawer('CAM periph')
    expect(drawer().textContent).not.toContain('This entry was not found.')
    expect(drawer().textContent).not.toContain('Could not load')
    expect(drawer().querySelector('[role=alert]')?.textContent?.trim()).toBe(
      'This entry could not be loaded.'
    )
    expect(drawer().querySelector('dl')).toBeNull()
  })

  it('waits for the first load instead of saying the type is missing', async () => {
    vi.mocked(getJson).mockReturnValue(new Promise(() => undefined))
    const { store } = await openDrawer('CAM periph', false)
    void store.list.load()
    await flushPromises()
    expect(drawer().textContent).not.toContain('This entry was not found.')
    expect(drawer().querySelector('[role=status]')?.textContent).toContain('Loading')
  })
})
