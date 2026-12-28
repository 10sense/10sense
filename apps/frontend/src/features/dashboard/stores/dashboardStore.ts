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

/**
 * The columns of the widest grid, for which upstream keeps an instance's own
 * place. Its places in narrower grids are only ever in `layouts`.
 */
export const WIDEST = 12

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

/** As upstream: over plain HTTP the browser has no `randomUUID`. */
const uniqueSuffix = () =>
  (crypto as Partial<Crypto>).randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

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
 * Saving follows upstream's WidgetManager.saveWidgets: the instances with their
 * places in the widest grid, plus those for the current column count in `layouts`.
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
  const columns = ref(WIDEST)
  /** Where the grid shows the instances now, by id. Saved for `columns` only, so a narrow window leaves the wide layout alone. */
  const shown = ref<Record<string, Place>>({})

  /** The grid has another column count: it reports the places anew. */
  function setColumns(count: number) {
    columns.value = count
    shown.value = {}
  }

  /** The firewall's layout is held. */
  const loaded = ref(false)

  /** Counts the edits begun and ended: an answer asked for before is of another state. */
  let edits = 0

  function replace(layout: Layout) {
    // Options that are the same stay the same object, so their widgets do not load again.
    const held = new Map(instances.value.map(({ id, widget }) => [id, widget]))
    options.value = layout.options
    instances.value = layout.instances.map((instance) => {
      const widget = held.get(instance.id)
      const same = widget && JSON.stringify(widget) === JSON.stringify(instance.widget)
      return same ? { ...instance, widget } : instance
    })
    layouts.value = layout.layouts
    shown.value = {}
    revision.value++
  }

  function apply(response: unknown) {
    const { modules: types, dashboard } = DashboardResponseSchema.parse(response)
    modules.value = new Map(types.map((type) => [type.id, type]))
    replace(normalize(dashboard))
    loaded.value = true
  }

  const dashboard = dataSlice({
    loadFailed: msg('dashboard.errors.layout'),
    async fetch() {
      const before = edits
      const response = await getJson('/core/dashboard/get_dashboard')
      if (edits === before) apply(response)
      return true
    },
  })

  /** Where an instance goes in the current column count: where it is, else its saved place for it, else its own. */
  function placement(instance: WidgetInstance): WidgetLayout {
    return {
      ...placeOf(instance),
      ...placeOf(layouts.value[columns.value]?.[instance.id] ?? {}),
      ...shown.value[instance.id],
    }
  }

  /** Places were saved for this column count. */
  const hasLayout = (count: number) => !!layouts.value[count]

  // Editing: a draft of the whole layout, kept until it is saved or dropped.

  const editing = ref(false)
  const dirty = ref(false)
  let saved: string | null = null

  /**
   * Begins an edit, of the layout as the firewall has it now: Save writes the
   * whole layout, and another tab or the upstream GUI may have changed it.
   */
  const edit = actionSlice<[]>({
    failed: msg('dashboard.errors.layout'),
    async run() {
      const before = edits
      const response = await getJson('/core/dashboard/get_dashboard')
      if (edits !== before) return
      apply(response)
      startEditing()
    },
  })

  function startEditing() {
    edits++
    saved = JSON.stringify({
      options: options.value,
      instances: instances.value,
      layouts: layouts.value,
    })
    editing.value = true
    dirty.value = false
  }

  function stopEditing() {
    edits++
    configuring.value = null
    editing.value = false
    dirty.value = false
    saved = null
  }

  function cancelEditing() {
    if (saved) {
      replace(JSON.parse(saved) as Layout)
    }
    stopEditing()
  }

  function change() {
    if (editing.value) dirty.value = true
  }

  /**
   * Where the grid has an instance (heights in upstream's pixels): the user
   * moved it, or the grid did (`byUser` false), which is no change to save.
   */
  function place(id: string, where: Place, byUser = true) {
    const instance = instances.value.find((item) => item.id === id)
    if (!instance) return
    const { x, y, w, h } = placement(instance)
    if (x === where.x && y === where.y && w === where.w && h === where.h) return
    shown.value[id] = where
    // Kept when the column count changes and comes back.
    const places = layouts.value[columns.value]
    if (places) places[id] = { ...places[id], id, ...where }
    if (columns.value === WIDEST) Object.assign(instance, where)
    if (byUser) change()
  }

  /** As upstream: the type's id while it is free, else the id with a random suffix. */
  function newId(type: string) {
    return instances.value.some((item) => item.id === type) ? `${type}-${uniqueSuffix()}` : type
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
      const before = edits
      const response = await getJson('/core/dashboard/get_defaults')
      // The edit was cancelled meanwhile.
      if (edits !== before) return
      apply(response)
      dirty.value = true
    },
  })

  /** The body of save_widgets: `widgets` as in the widest grid, `layouts` with this column count's places. */
  function serialize() {
    const ids = new Set(instances.value.map((item) => item.id))
    const kept = Object.entries(layouts.value).map(([count, places]) => [
      count,
      Object.fromEntries(Object.entries(places).filter(([id]) => ids.has(id))),
    ])
    const current = Object.fromEntries(
      instances.value.map((item) => [item.id, { id: item.id, ...placement(item) }])
    )
    const widest = columns.value === WIDEST
    return {
      options: options.value,
      widgets: widest
        ? instances.value.map((item) => ({ ...item, ...placement(item) }))
        : instances.value,
      layouts: { ...Object.fromEntries(kept), [columns.value]: current },
    }
  }

  const save = actionSlice<[]>({
    failed: msg('dashboard.errors.save'),
    done: msg('dashboard.saved'),
    async run() {
      const before = edits
      const body = serialize()
      const { result } = DashboardSaveResultSchema.parse(
        await postJson('/core/dashboard/save_widgets', body)
      )
      if (result !== 'saved') return []
      // The page was left meanwhile, which put the old layout back: it loads anew.
      if (edits !== before) return
      layouts.value = body.layouts
      stopEditing()
    },
  })

  /** The draft is being stored or replaced: a change made now would be lost. */
  const locked = computed(() => save.busy || restoreDefaults.busy)

  // Polling, for every widget.

  const paused = ref(false)
  const lastUpdated = ref<Date | null>(null)
  /** Bumped by the Refresh button: every widget loads again. */
  const reloads = ref(0)

  function markUpdated() {
    lastUpdated.value = new Date()
  }

  /** The Refresh button: the layout and every widget; also retries after a rejected key. */
  function reload() {
    appStore.clearUnauthorized()
    reloads.value++
    return dashboard.load()
  }

  return {
    modules,
    instances,
    revision,
    columns,
    setColumns,
    dashboard,
    placement,
    hasLayout,
    load: () => dashboard.load(),
    loaded,
    editing,
    dirty,
    edit,
    locked,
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
