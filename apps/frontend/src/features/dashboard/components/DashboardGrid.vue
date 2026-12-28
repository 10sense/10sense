<script setup lang="ts">
import { computed, markRaw, onMounted, useTemplateRef, watch } from 'vue'
import { useDebounceFn, useResizeObserver } from '@vueuse/core'
import type { GridStack as Grid, GridStackNode } from 'gridstack'
import { GridStack, type GridStackOptions, type GridStackWidget } from 'gridstack/dist/vue'
// GridStack places its items with its own stylesheet (positions and sizes per
// column count, drag and resize handles): Vuetify has no draggable grid.
import 'gridstack/dist/gridstack.css'
import { useDashboardStore, WIDEST, type WidgetInstance } from '../stores/dashboardStore'
import { MIN_W, widgetTypes } from '../widgets/registry'
import { DEFAULT_ROWS, MIN_ROWS, ROW_HEIGHT, toPixels, toRows } from '../widgets/rows'
import DashboardTile from './DashboardTile.vue'

/**
 * The widgets on upstream's grid: GridStack with the columns of dashboard.volt,
 * so places and widths mean the same in both GUIs. Heights are whole rows
 * (rows.ts), which the store keeps in upstream's pixels. The store holds the
 * instances; the grid reports where they are.
 */
const store = useDashboardStore()

const options: GridStackOptions = {
  column: WIDEST,
  columnOpts: {
    breakpoints: [
      { w: 500, c: 1 },
      { w: 900, c: 3 },
      { w: 9999, c: WIDEST },
    ],
  },
  staticGrid: true,
  cellHeight: ROW_HEIGHT,
  margin: '0.25rem',
  resizable: { handles: 'all' },
}
const components = { tile: markRaw(DashboardTile) }

const host = useTemplateRef<{ getGrid(): Grid | null }>('stack')
const grid = () => host.value?.getGrid() ?? null
/** A row in pixels, as the root font size makes it. */
const rowPixels = () => grid()?.getCellHeight(true) ?? 0

/** A tile's rows: from the height stored, else its type's. */
function rowsOf(instance: WidgetInstance, h: number | undefined) {
  const type = widgetTypes[instance.type]
  const min = type?.minRows ?? MIN_ROWS
  const row = rowPixels()
  if (h === undefined || !row) return Math.max(min, type?.rows ?? DEFAULT_ROWS)
  return toRows(h, row, min)
}

function item(instance: WidgetInstance): GridStackWidget {
  const type = widgetTypes[instance.type]
  const { x, y, w, h } = store.placement(instance)
  const widget: GridStackWidget = {
    id: instance.id,
    x,
    y,
    w: w ?? type?.w ?? MIN_W,
    h: rowsOf(instance, h),
    minW: type?.minW ?? MIN_W,
    minH: type?.minRows ?? MIN_ROWS,
    component: 'tile',
    props: { id: instance.id },
  }
  return Object.fromEntries(
    Object.entries(widget).filter(([, value]) => value !== undefined)
  ) as GridStackWidget
}

function placeAll() {
  grid()?.load(store.instances.map(item))
}

/** Tells the store places in pixels; a height still in the same rows keeps its stored pixels. */
function place(nodes: GridStackNode[], byUser: boolean) {
  for (const { id, x = 0, y = 0, w = MIN_W, h = MIN_ROWS } of nodes) {
    const instance = store.instances.find((each) => each.id === id)
    if (!id || !instance) continue
    const stored = store.placement(instance).h
    const same = stored !== undefined && rowsOf(instance, stored) === h
    store.place(id, { x, y, w, h: same ? stored : toPixels(h, rowPixels()) }, byUser)
  }
}

let arranging = false
function report(_event: Event, nodes: GridStackNode[]) {
  // Places in a column count the store does not know yet: `arrange` follows.
  if (arranging || grid()?.getColumn() !== store.columns) return
  place(nodes, true)
}

/**
 * Lays out all tiles for the grid's column count: at their places for it, or,
 * when none were saved, as GridStack scales the widest layout. It reports no
 * scaling, so all places are read from it afterwards.
 */
function arrange() {
  const current = grid()
  if (!current) return
  const count = current.getColumn()
  store.setColumns(count)
  arranging = true
  if (count === WIDEST || store.hasLayout(count)) placeAll()
  else {
    current.column(WIDEST, 'none')
    placeAll()
    current.column(count)
    current.compact()
  }
  arranging = false
  place(current.engine.nodes, false)
}

onMounted(arrange)

// Replaced as a whole (loaded, cancelled, defaults), or one added or removed.
const ids = computed(() => store.instances.map((instance) => instance.id).join(' '))
watch([() => store.revision, ids], ([revision], [before]) =>
  revision === before ? placeAll() : arrange()
)

watch(
  () => store.editing && !store.locked,
  (movable) => grid()?.setStatic(!movable)
)

// As upstream's _syncResponsiveLayout: a new column count takes its saved places, if any.
const root = useTemplateRef<HTMLElement>('root')
useResizeObserver(
  root,
  useDebounceFn(() => {
    const count = grid()?.getColumn()
    if (count !== undefined && count !== store.columns) arrange()
  }, 150)
)
</script>

<template>
  <div ref="root">
    <GridStack
      ref="stack"
      :options="options"
      :components="components"
      @change="report"
      @added="report"
    >
      <template #empty>
        <p class="text-medium-emphasis">{{ $t('dashboard.empty') }}</p>
      </template>
    </GridStack>
  </div>
</template>
