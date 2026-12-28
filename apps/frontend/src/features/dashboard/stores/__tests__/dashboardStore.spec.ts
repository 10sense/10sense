import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { useAppStore } from '@/features/app/stores/appStore'
import { useDashboardStore } from '../dashboardStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const module = (id: string, multiple = false) => ({
  id,
  module: `${id}.js`,
  link: '',
  multiple,
  translations: { title: id },
})

// As get_dashboard sends it: PHP's empty arrays, a legacy entry without
// `type`, a plugin widget, GridStack's own keys and upstream's string width.
const saved = {
  modules: [module('systeminformation'), module('healthgraph', true), module('plugin')],
  dashboard: {
    options: [],
    widgets: [
      { id: 'systeminformation', x: 0, y: 0, w: '2', h: 300 },
      {
        id: 'healthgraph',
        type: 'healthgraph',
        x: 2,
        y: 0,
        w: 4,
        h: 450,
        minW: 3,
        widget: { category: 'system', stacked: true },
      },
      { id: 'plugin', type: 'plugin', x: 6, y: 0, w: 2, h: 200, widget: [] },
    ],
    layouts: { 3: { systeminformation: { id: 'systeminformation', x: 0, y: 0, w: 3, h: 300 } } },
  },
}

const defaults = {
  modules: saved.modules,
  dashboard: { options: [], widgets: [{ id: 'systeminformation', x: 0, y: 0, w: 2 }] },
}

async function loaded() {
  vi.mocked(getJson).mockImplementation(async (path) =>
    path === '/core/dashboard/get_defaults' ? defaults : saved
  )
  vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
  const store = useDashboardStore()
  await store.load()
  return store
}

const posted = () => vi.mocked(postJson).mock.calls[0]?.[1] as Record<string, unknown>

describe('dashboardStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getJson).mockReset()
    vi.mocked(postJson).mockReset()
  })

  it('reads upstream entries, taking the type from the id of older ones', async () => {
    const store = await loaded()

    expect(store.instances.map(({ id, type }) => [id, type])).toEqual([
      ['systeminformation', 'systeminformation'],
      ['healthgraph', 'healthgraph'],
      ['plugin', 'plugin'],
    ])
    expect(store.instances[0]?.w).toBe(2)
    expect(store.modules.get('healthgraph')?.multiple).toBe(true)
  })

  it('places an instance by its layout for the current column count, else by its own', async () => {
    const store = await loaded()
    const [system, health] = store.instances

    store.setColumns(3)
    expect(store.placement(system!)).toEqual({ x: 0, y: 0, w: 3, h: 300 })
    expect(store.placement(health!)).toEqual({ x: 2, y: 0, w: 4, h: 450 })
    store.setColumns(12)
    expect(store.placement(system!)).toEqual({ x: 0, y: 0, w: 2, h: 300 })
  })

  it('saves what it read unchanged, plus the places for the current column count', async () => {
    const store = await loaded()
    await store.edit.run()
    store.place('healthgraph', { x: 4, y: 1, w: 4, h: 450 })

    expect(await store.save.run()).toBe(true)

    expect(postJson).toHaveBeenCalledWith('/core/dashboard/save_widgets', expect.anything())
    expect(posted()).toEqual({
      options: {},
      widgets: [
        { id: 'systeminformation', type: 'systeminformation', x: 0, y: 0, w: 2, h: 300 },
        {
          id: 'healthgraph',
          type: 'healthgraph',
          x: 4,
          y: 1,
          w: 4,
          h: 450,
          minW: 3,
          widget: { category: 'system', stacked: true },
        },
        { id: 'plugin', type: 'plugin', x: 6, y: 0, w: 2, h: 200, widget: {} },
      ],
      layouts: {
        3: { systeminformation: { id: 'systeminformation', x: 0, y: 0, w: 3, h: 300 } },
        12: {
          systeminformation: { id: 'systeminformation', x: 0, y: 0, w: 2, h: 300 },
          healthgraph: { id: 'healthgraph', x: 4, y: 1, w: 4, h: 450 },
          plugin: { id: 'plugin', x: 6, y: 0, w: 2, h: 200 },
        },
      },
    })
    expect(store.editing).toBe(false)
  })

  it('drops removed instances from every saved layout', async () => {
    const store = await loaded()
    await store.edit.run()
    store.remove('systeminformation')

    await store.save.run()

    const layouts = posted().layouts as Record<string, Record<string, unknown>>
    expect(layouts['3']).toEqual({})
    expect(Object.keys(layouts['12']!)).toEqual(['healthgraph', 'plugin'])
  })

  it('stays in the draft when the firewall does not answer "saved"', async () => {
    const store = await loaded()
    await store.edit.run()
    store.remove('plugin')
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })

    expect(await store.save.run()).toBe(false)
    expect(store.editing).toBe(true)
  })

  it('names a new instance after its type, unless that is taken', async () => {
    const store = await loaded()
    await store.edit.run()

    store.duplicate('healthgraph')
    store.duplicate('systeminformation')

    const copies = store.instances.filter((item) => item.type === 'healthgraph')
    expect(copies).toHaveLength(2)
    expect(copies[1]?.id).toMatch(/^healthgraph-[0-9a-f-]{36}$/)
    expect(copies[1]?.widget).toEqual({ category: 'system', stacked: true })
    expect(copies[1]?.widget).not.toBe(copies[0]?.widget)
    expect(copies[1]?.w).toBe(4)
    // Not a multiple type: not duplicated.
    expect(store.instances.filter((item) => item.type === 'systeminformation')).toHaveLength(1)
    expect(store.dirty).toBe(true)
  })

  it('cancelling an edit puts back the layout as it was', async () => {
    const store = await loaded()
    await store.edit.run()
    const revision = store.revision
    store.remove('healthgraph')
    store.place('systeminformation', { x: 5, y: 5, w: 5, h: 5 })

    store.cancelEditing()

    expect(store.instances).toHaveLength(3)
    expect(store.instances[0]).toMatchObject({ x: 0, y: 0, w: 2, h: 300 })
    expect(store.revision).toBe(revision + 1)
    expect(store.editing).toBe(false)
  })

  it('restores the defaults into the draft, storing nothing until saved', async () => {
    const store = await loaded()
    await store.edit.run()

    expect(await store.restoreDefaults.run()).toBe(true)

    expect(store.instances.map((item) => item.id)).toEqual(['systeminformation'])
    expect(store.dirty).toBe(true)
    expect(postJson).not.toHaveBeenCalled()
  })

  it('marks changes only while editing', async () => {
    const store = await loaded()

    store.place('systeminformation', { x: 0, y: 0, w: 2, h: 320 })
    expect(store.dirty).toBe(false)
    expect(store.instances[0]?.h).toBe(320)
  })

  it('moves an instance in the saved layout of the current column count too', async () => {
    const store = await loaded()
    store.setColumns(3)
    await store.edit.run()
    store.place('systeminformation', { x: 0, y: 4, w: 2, h: 300 })

    expect(store.placement(store.instances[0]!)).toEqual({ x: 0, y: 4, w: 2, h: 300 })
    expect(store.dirty).toBe(true)
  })

  describe('in a narrow grid', () => {
    it('saves its places for that column count only, keeping the wide layout', async () => {
      const store = await loaded()
      store.setColumns(1)
      await store.edit.run()
      store.instances.forEach(({ id }, y) => store.place(id, { x: 0, y, w: 1, h: 300 }))

      await store.save.run()

      const body = posted() as { widgets: unknown[]; layouts: Record<string, unknown> }
      expect(body.widgets).toMatchObject([
        { x: 0, y: 0, w: 2, h: 300 },
        { x: 2, y: 0, w: 4, h: 450 },
        { x: 6, y: 0, w: 2, h: 200 },
      ])
      expect(body.layouts['1']).toMatchObject({
        healthgraph: { x: 0, y: 1, w: 1, h: 300 },
        plugin: { x: 0, y: 2, w: 1, h: 300 },
      })
    })

    it('saves a layout it did not touch as it was', async () => {
      const store = await loaded()
      store.setColumns(3)
      await store.edit.run()
      store.setWidgetOptions('healthgraph', { category: 'traffic' })

      await store.save.run()

      const layouts = posted().layouts as Record<string, Record<string, unknown>>
      expect(layouts['3']!.systeminformation).toEqual({
        id: 'systeminformation',
        x: 0,
        y: 0,
        w: 3,
        h: 300,
      })
    })
  })

  it('takes no move of the grid itself for a change', async () => {
    const store = await loaded()
    await store.edit.run()
    store.place('systeminformation', { x: 1, y: 0, w: 2, h: 300 }, false)
    expect(store.dirty).toBe(false)
  })

  it('names a second instance also where the browser has no randomUUID (plain HTTP)', async () => {
    const store = await loaded()
    await store.edit.run()
    vi.stubGlobal('crypto', {})
    store.duplicate('healthgraph')
    vi.unstubAllGlobals()
    expect(store.instances.at(-1)?.id).toMatch(/^healthgraph-[0-9a-z]+-[0-9a-z]+$/)
  })

  describe('while the firewall answers', () => {
    /** Answers the next GET when told to. */
    function held() {
      let answer: (value: unknown) => void = () => {}
      vi.mocked(getJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      return (value: unknown) => answer(value)
    }
    const other = { ...saved, dashboard: { widgets: [{ id: 'plugin', x: 0, y: 0, w: 5 }] } }

    it('edits the layout as the firewall has it now', async () => {
      const store = await loaded()
      vi.mocked(getJson).mockResolvedValue(other)
      expect(await store.edit.run()).toBe(true)
      expect(store.instances.map(({ id }) => id)).toEqual(['plugin'])
      expect(store.editing).toBe(true)
      expect(store.dirty).toBe(false)
    })

    it('begins no edit when the layout cannot be read', async () => {
      const store = await loaded()
      vi.mocked(getJson).mockRejectedValue(new Error('no'))
      expect(await store.edit.run()).toBe(false)
      expect(store.editing).toBe(false)
      expect(store.instances).toHaveLength(3)
    })

    it('a load that ends during an edit leaves the draft alone', async () => {
      const store = await loaded()
      const answer = held()
      const load = store.load()
      await store.edit.run()
      store.remove('plugin')
      answer(other)
      await load
      expect(store.instances.map(({ id }) => id)).toEqual(['systeminformation', 'healthgraph'])
    })

    it('begins no edit after the page was left', async () => {
      const store = await loaded()
      const answer = held()
      const edit = store.edit.run()
      store.cancelEditing()
      answer(saved)
      await edit
      expect(store.editing).toBe(false)
    })

    it('a save that ends after the page was left keeps no stale draft', async () => {
      const store = await loaded()
      await store.edit.run()
      store.remove('plugin')
      let answer: (value: unknown) => void = () => {}
      vi.mocked(postJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      const save = store.save.run()
      store.cancelEditing()
      answer({ result: 'saved' })
      expect(await save).toBe(true)
      expect(store.editing).toBe(false)
      await store.load()
      expect(store.instances).toHaveLength(3)
    })

    it('is not loaded by an answer that was dropped', async () => {
      const store = useDashboardStore()
      const answer = held()
      const load = store.load()
      store.cancelEditing()
      answer(saved)
      await load
      expect(store.loaded).toBe(false)
    })

    it('defaults that come after Cancel are dropped', async () => {
      const store = await loaded()
      await store.edit.run()
      const answer = held()
      const restore = store.restoreDefaults.run()
      expect(store.locked).toBe(true)
      store.cancelEditing()
      answer(defaults)
      await restore
      expect(store.instances).toHaveLength(3)
      expect(store.dirty).toBe(false)
    })
  })

  it('keeps the options of a widget as they are when they did not change', async () => {
    const store = await loaded()
    const { widget } = store.instances[1]!
    await store.load()
    expect(store.instances[1]!.widget).toBe(widget)
  })

  it('Refresh reads the layout and clears a rejected key', async () => {
    const store = useDashboardStore()
    vi.mocked(getJson).mockResolvedValue(saved)
    const app = useAppStore()
    app.unauthorized = true
    await store.reload()
    expect(app.unauthorized).toBe(false)
    expect(store.loaded).toBe(true)
  })
})
