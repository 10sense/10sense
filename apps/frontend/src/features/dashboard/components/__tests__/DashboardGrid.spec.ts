import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { GridStack, GridStackNode } from 'gridstack'
import { getJson, postJson } from '@/lib/api'
import { useDashboardStore } from '../../stores/dashboardStore'
import DashboardGrid from '../DashboardGrid.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

// Four tiles as upstream stores them: three in a row, one below.
const wide = { a: [0, 0, 4], b: [4, 0, 4], c: [8, 0, 4], d: [0, 4, 12] } as const
const ids = Object.keys(wide) as (keyof typeof wide)[]
const placeIn = (places: Record<string, readonly number[]>, id: string) => {
  const [x, y, w] = places[id]!
  return { x, y, w, h: 256 }
}
const response = (layouts: Record<string, unknown> = {}) => ({
  modules: ids.map((id) => ({
    id,
    module: `${id}.js`,
    link: '',
    multiple: true,
    translations: { title: id },
  })),
  dashboard: {
    options: [],
    widgets: ids.map((id) => ({ id, type: id, ...placeIn(wide, id) })),
    layouts,
  },
})

let width = 1200
let resized: (() => void)[] = []
let wrapper: VueWrapper | undefined

/** The real grid, at a width that jsdom does not have. */
async function mounted(at: number, layouts?: Record<string, unknown>) {
  width = at
  vi.mocked(getJson).mockResolvedValue(response(layouts))
  vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
  const store = useDashboardStore()
  await store.load()
  wrapper = mount(DashboardGrid, { attachTo: document.body })
  await flushPromises()
  const { gridstack: grid } = wrapper.element.querySelector('.grid-stack') as HTMLElement & {
    gridstack: GridStack
  }
  // The first width: GridStack reads it from its element.
  await resize(grid, at)
  return { store, grid }
}

async function resize(grid: GridStack, to: number) {
  width = to
  grid.onResize(to)
  resized.forEach((call) => call())
  await new Promise((resolve) => setTimeout(resolve, 200))
  await flushPromises()
}

const shown = (grid: GridStack) =>
  Object.fromEntries(grid.engine.nodes.map(({ id, x, y, w }: GridStackNode) => [id, [x, y, w]]))
const held = (store: ReturnType<typeof useDashboardStore>) =>
  Object.fromEntries(
    store.instances.map((item) => {
      const { x, y, w } = store.placement(item)
      return [item.id, [x, y, w]]
    })
  )
type Body = {
  widgets: { id: string; x: number; y: number; w: number }[]
  layouts: Record<string, Record<string, { x: number; y: number; w: number }>>
}
async function saved(store: ReturnType<typeof useDashboardStore>) {
  await store.edit.run()
  await store.save.run()
  const { widgets, layouts } = vi.mocked(postJson).mock.lastCall![1] as Body
  return {
    widgets: Object.fromEntries(widgets.map(({ id, x, y, w }) => [id, [x, y, w]])),
    layout: (count: number) =>
      Object.fromEntries(
        Object.entries(layouts[count] ?? {}).map(([id, { x, y, w }]) => [id, [x, y, w]])
      ),
  }
}

describe('DashboardGrid', () => {
  beforeEach(() => {
    resized = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(call: ResizeObserverCallback) {
          const entry = { contentRect: { width, height: 0 } } as ResizeObserverEntry
          resized.push(() => call([entry], this as unknown as ResizeObserver))
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width)
  })
  afterEach(() => {
    wrapper?.unmount()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each([400, 800])('keeps the wide layout when saved from a window of %i px', async (at) => {
    const { store, grid } = await mounted(at)
    expect(grid.getColumn()).toBe(at === 400 ? 1 : 3)
    expect(held(store)).toEqual(shown(grid))

    const body = await saved(store)

    expect(body.widgets).toEqual(wide)
    expect(body.layout(grid.getColumn())).toEqual(shown(grid))
  })

  it('has the places the grid shows after each change of the column count', async () => {
    const { store, grid } = await mounted(1200)
    for (const to of [800, 400, 800, 1200]) {
      await resize(grid, to)
      expect(store.columns).toBe(grid.getColumn())
      expect(held(store)).toEqual(shown(grid))
    }
    expect(shown(grid)).toEqual(wide)
    expect((await saved(store)).layout(12)).toEqual(wide)
  })

  it('shows and keeps the layout saved for a column count', async () => {
    const narrow = { a: [0, 0, 3], b: [0, 4, 2], c: [0, 8, 2], d: [0, 12, 3] }
    const places = Object.fromEntries(ids.map((id) => [id, { id, ...placeIn(narrow, id) }]))
    const { store, grid } = await mounted(800, { 3: places })
    expect(shown(grid)).toEqual(narrow)

    const body = await saved(store)
    expect(body.layout(3)).toEqual(narrow)
    expect(body.widgets).toEqual(wide)
  })

  it('puts the tiles back as they were when an edit in a narrow window is cancelled', async () => {
    const { store, grid } = await mounted(800)
    const before = shown(grid)
    await store.edit.run()
    await flushPromises()
    grid.update(grid.engine.nodes.find(({ id }) => id === 'a')!.el!, { w: 3 })
    store.remove('d')
    await flushPromises()
    expect(store.dirty).toBe(true)

    store.cancelEditing()
    await flushPromises()

    expect(shown(grid)).toEqual(before)
    expect(held(store)).toEqual(before)
  })

  it('adds a widget in a narrow window without moving the others in the wide layout', async () => {
    const { store, grid } = await mounted(400)
    await store.edit.run()
    store.add('a')
    await flushPromises()
    expect(held(store)).toEqual(shown(grid))
    await store.save.run()

    const { widgets } = vi.mocked(postJson).mock.lastCall![1] as Body
    expect(widgets.slice(0, 4)).toMatchObject(ids.map((id) => placeIn(wide, id)))
  })
})
