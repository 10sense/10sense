<script setup lang="ts">
import { computed, markRaw, onMounted, useTemplateRef, watch } from 'vue'
import { useDebounceFn, useResizeObserver } from '@vueuse/core'
import { GridStack as Grid, type GridStackNode } from 'gridstack'
import { GridStack, type GridStackOptions, type GridStackWidget } from 'gridstack/dist/vue'
// GridStack places its items with its own stylesheet (positions and sizes per
// column count, drag and resize handles): Vuetify has no draggable grid.
import 'gridstack/dist/gridstack.css'
import { useDashboardStore, type WidgetInstance } from '../stores/dashboardStore'
import { MIN_W, widgetTypes } from '../widgets/registry'
import DashboardTile from './DashboardTile.vue'

/**
 * The widgets on upstream's grid: GridStack with the options of
 * dashboard.volt, so places and sizes mean the same in both GUIs. `h` is in
 * pixels (cellHeight 1) and every tile grows to its content. The store holds
 * the instances; the grid reports where they are.
 */
const store = useDashboardStore()

const options: GridStackOptions = {
  column: 12,
  columnOpts: {
    breakpoints: [
      { w: 500, c: 1 },
      { w: 900, c: 3 },
      { w: 9999, c: 12 },
    ],
  },
  staticGrid: true,
  cellHeight: 1,
  margin: 5,
  sizeToContent: true,
  resizable: { handles: 'all' },
}
const components = { tile: markRaw(DashboardTile) }

// A tile's content is teleported in after GridStack has placed the tile, and
// the tile sizes itself once it is there (DashboardTile). Until then there is
// nothing to measure, and GridStack would log an error for each tile.
Grid.resizeToContentCB = (el) => {
  if (el.querySelector('.grid-stack-item-content')?.firstElementChild) {
    el.gridstackNode?.grid?.resizeToContent(el)
  }
}

/** As upstream's createGridItem: the height the firewall sent caps a widget that sizes to its content. */
function item(instance: WidgetInstance): GridStackWidget {
  const type = widgetTypes[instance.type]
  const { x, y, w, h } = store.placement(instance)
  const persisted = store.persistedHeight(instance.id)
  const capped = typeof type?.sizeToContent === 'number' && persisted !== undefined
  const widget: GridStackWidget = {
    id: instance.id,
    x,
    y,
    w: w ?? type?.w ?? MIN_W,
    h,
    minW: type?.minW ?? MIN_W,
    minH: type?.minH,
    sizeToContent: capped ? persisted : type?.sizeToContent,
    component: 'tile',
    props: { id: instance.id },
  }
  return Object.fromEntries(
    Object.entries(widget).filter(([, value]) => value !== undefined)
  ) as GridStackWidget
}

const host = useTemplateRef<{ getGrid(): Grid | null }>('grid')
const grid = () => host.value?.getGrid() ?? null

function placeAll() {
  grid()?.load(store.instances.map(item))
}

function report(_event: Event, nodes: GridStackNode[]) {
  for (const { id, x = 0, y = 0, w = MIN_W, h = 0 } of nodes) {
    if (id) store.place(id, { x, y, w, h })
  }
}

onMounted(() => {
  const current = grid()
  if (!current) return
  store.columns = current.getColumn()
  placeAll()
})

// Added, removed or replaced as a whole (loaded, cancelled, defaults).
const ids = computed(() => store.instances.map((instance) => instance.id).join(' '))
watch([ids, () => store.revision], placeAll)

watch(
  () => store.editing,
  (editing) => grid()?.setStatic(!editing)
)

// As upstream's _syncResponsiveLayout: a new column count takes its saved places, if any.
const root = useTemplateRef<HTMLElement>('root')
useResizeObserver(
  root,
  useDebounceFn(() => {
    const current = grid()
    const count = current?.getColumn()
    if (!current || count === undefined || count === store.columns) return
    store.columns = count
    if (store.hasLayout(count)) placeAll()
    else current.compact()
  }, 150)
)
</script>

<template>
  <div ref="root">
    <GridStack
      ref="grid"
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
