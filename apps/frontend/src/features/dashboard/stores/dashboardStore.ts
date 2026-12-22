import { defineStore } from 'pinia'
import { computed, ref, shallowRef, toRaw } from 'vue'
import {
  DashboardResponseSchema,
  DashboardSaveResultSchema,
  type DashboardLayout,
  type DashboardModule,
  type WidgetEntry,
  type WidgetLayout,
} from '@shared/zod/core/dashboard.dto'
import { msg } from '@shared/i18n/message'
import { getJson, postJson } from '@/lib/api'
import { useAppStore } from '@/features/app/stores/appStore'
import { actionSlice, dataSlice } from '@/store/slices'

/** A placed widget: an upstream entry whose `type` is always set. */
export type WidgetInstance = WidgetEntry & { type: string }

/** Where an instance sits, as GridStack reports it. */
export type Place = Required<Pick<WidgetLayout, 'x' | 'y' | 'w' | 'h'>>

interface Layout {
  options: DashboardLayout['options']
  instances: WidgetInstance[]
  layouts: DashboardLayout['layouts']
}

/** As upstream's repository `_normalize`: older entries name the type only in `id`. */
function normalize({ options, widgets, layouts }: DashboardLayout): Layout {
  return {
    options,
    instances: widgets.map((widget) => ({ ...widget, type: widget.type ?? widget.id })),
    layouts,
  }
}

/** The place alone, without the keys it does not set. */
function placeOf(layout: WidgetLayout): WidgetLayout {
  const place: WidgetLayout = {}
  for (const key of ['x', 'y', 'w', 'h'] as const) {
    if (layout[key] !== undefined) place[key] = layout[key]
  }
  return place
}

/**
 * The user's dashboard (OPNsense\Core\Api\DashboardController), in upstream's
 * own format: the layout belongs to the user of the API key and the upstream
 * GUI shows the same one, so every key 10sense does not use is kept as it came.
 * Saving follows upstream's WidgetManager.saveWidgets: the instances where they
 * are now, plus their places for the current column count in `layouts`.
 *
 * Also the page state that every widget polls by: paused, and reloads.
 */
export const useDashboardStore = defineStore('dashboard', () => {
  const appStore = useAppStore()

  /** The widget types the user may place, by id. */
  const modules = shallowRef(new Map<string, DashboardModule>())
  const options = ref<Layout['options']>({})
  const instances = ref<WidgetInstance[]>([])
  const layouts = ref<Layout['layouts']>({})

  /** Bumped when the instances are replaced as a whole, so the grid places them all again. */
  const revision = ref(0)
  /** The grid's column count; its saved places for this count go first. */
  const columns = ref(12)

  /**
   * Each instance's height as the firewall sent it (upstream's persistedConfig):
   * it caps a widget that sizes to its content, while heights GridStack
   * measures in this session do not.
   */
  let persistedHeights = new Map<string, number>()
  const persistedHeight = (id: string) => persistedHeights.get(id)

  function apply(response: unknown) {
    const { modules: types, dashboard } = DashboardResponseSchema.parse(response)
    modules.value = new Map(types.map((type) => [type.id, type]))
    const layout = normalize(dashboard)
    persistedHeights = new Map(
      layout.instances.flatMap(({ id, h }) => (h === undefined ? [] : [[id, h] as const]))
    )
    options.value = layout.options
    instances.value = layout.instances
    layouts.value = layout.layouts
    revision.value++
  }

  const dashboard = dataSlice({
    loadFailed: msg('dashboard.errors.layout'),
    async fetch() {
      apply(await getJson('/core/dashboard/get_dashboard'))
      return true
    },
  })

  /** Where an instance goes in the current column count: its saved place for it, else its own. */
  function placement(instance: WidgetInstance): WidgetLayout {
    return { ...placeOf(instance), ...placeOf(layouts.value[columns.value]?.[instance.id] ?? {}) }
  }

  /** Places were saved for this column count. */
  const hasLayout = (count: number) => !!layouts.value[count]

  // Editing: a draft of the whole layout, kept until it is saved or dropped.

  const editing = ref(false)
  const dirty = ref(false)
  let saved: string | null = null

  function startEditing() {
    saved = JSON.stringify({
      options: options.value,
      instances: instances.value,
      layouts: layouts.value,
    })
    editing.value = true
    dirty.value = false
  }

  function stopEditing() {
    configuring.value = null
    editing.value = false
    dirty.value = false
    saved = null
  }

  function cancelEditing() {
    if (saved) {
      const layout = JSON.parse(saved) as Layout
      options.value = layout.options
      instances.value = layout.instances
      layouts.value = layout.layouts
      revision.value++
    }
    stopEditing()
  }

  function change() {
    if (editing.value) dirty.value = true
  }

  /** GridStack moved, resized or sized an instance to its content. */
  function place(id: string, where: Place) {
    const instance = instances.value.find((item) => item.id === id)
    if (!instance) return
    const { x, y, w, h } = placement(instance)
    if (x === where.x && y === where.y && w === where.w && h === where.h) return
    // The saved place for this column count comes first (see `placement`): it moves too.
    const saved = layouts.value[columns.value]?.[id]
    Object.assign(instance, where)
    if (saved) Object.assign(saved, where)
    change()
  }

  /** As upstream: the type's id while it is free, else the id with a random suffix. */
  function newId(type: string) {
    return instances.value.some((item) => item.id === type)
      ? `${type}-${crypto.randomUUID()}`
      : type
  }

  /** Placed where there is room; the grid reports the place. */
  function add(type: string, widget?: Record<string, unknown>, w?: number) {
    const instance: WidgetInstance = { id: newId(type), type, ...(w ? { w } : {}) }
    if (widget) instance.widget = widget
    instances.value.push(instance)
    change()
    return instance.id
  }

  function remove(id: string) {
    instances.value = instances.value.filter((item) => item.id !== id)
    change()
  }

  /** Upstream's cloneInstance: the same type, options and width. */
  function duplicate(id: string) {
    const source = instances.value.find((item) => item.id === id)
    if (!source || !modules.value.get(source.type)?.multiple) return
    add(source.type, structuredClone(toRaw(source.widget) ?? {}), source.w)
  }

  /** The instance whose options are open, if any. */
  const configuring = ref<string | null>(null)

  function setWidgetOptions(id: string, widget: Record<string, unknown>) {
    const instance = instances.value.find((item) => item.id === id)
    if (!instance) return
    instance.widget = widget
    change()
  }

  /** As upstream: the default layout goes into the draft, and is stored only when saved. */
  const restoreDefaults = actionSlice<[]>({
    failed: msg('dashboard.errors.defaults'),
    async run() {
      apply(await getJson('/core/dashboard/get_defaults'))
      dirty.value = true
    },
  })

  /** The body of save_widgets: `widgets` where they are now, `layouts` with this column count's places. */
  function serialize() {
    const ids = new Set(instances.value.map((item) => item.id))
    const kept = Object.entries(layouts.value).map(([count, places]) => [
      count,
      Object.fromEntries(Object.entries(places).filter(([id]) => ids.has(id))),
    ])
    const current = Object.fromEntries(
      instances.value.map((item) => [item.id, { id: item.id, ...placeOf(item) }])
    )
    return {
      options: options.value,
      widgets: instances.value,
      layouts: { ...Object.fromEntries(kept), [columns.value]: current },
    }
  }

  const save = actionSlice<[]>({
    failed: msg('dashboard.errors.save'),
    done: msg('dashboard.saved'),
    async run() {
      const body = serialize()
      const { result } = DashboardSaveResultSchema.parse(
        await postJson('/core/dashboard/save_widgets', body)
      )
      if (result !== 'saved') return []
      layouts.value = body.layouts
      stopEditing()
    },
  })

  // Polling, for every widget.

  const paused = ref(false)
  const lastUpdated = ref<Date | null>(null)
  /** Bumped by the Refresh button: every widget loads again. */
  const reloads = ref(0)

  function markUpdated() {
    lastUpdated.value = new Date()
  }

  /** The Refresh button: also retries after a rejected key. */
  function reload() {
    appStore.clearUnauthorized()
    reloads.value++
  }

  return {
    modules,
    instances,
    revision,
    columns,
    dashboard,
    placement,
    persistedHeight,
    hasLayout,
    load: () => dashboard.load(),
    loaded: computed(() => dashboard.data !== null),
    editing,
    dirty,
    startEditing,
    cancelEditing,
    place,
    add,
    remove,
    duplicate,
    configuring,
    setWidgetOptions,
    restoreDefaults,
    save,
    paused,
    lastUpdated,
    reloads,
    markUpdated,
    reload,
  }
})
