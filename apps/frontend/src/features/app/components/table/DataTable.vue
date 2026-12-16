<script setup lang="ts" generic="T extends object">
import { computed } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useDefaults } from 'vuetify'
import { VDataTable, VDataTableServer } from 'vuetify/components'
import type { TableOptions } from '@/lib/api'
import { isRowClick } from '@/features/app/composables/rowClick'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import type { DataColumn } from './useColumns'

/**
 * A list as a Vuetify data table, sorted and paged. With `itemsLength`, the
 * firewall pages and sorts it (`v-data-table-server`): `items` is one page,
 * and `update:options` asks for the next. Without, `items` is the whole list.
 * Appearance comes from the `DataTable` defaults (`plugins/vuetify.ts`); this
 * holds the behaviour every list shares: row navigation, the open row,
 * choosing rows, the row header, loading and "no matches".
 */
const props = defineProps<{
  /** The columns shown (`useColumns().headers`). */
  headers: readonly DataColumn<T>[]
  items: readonly T[]
  /** The field that identifies a row: the open record's id, and what selection holds. */
  itemValue: keyof T & string
  /** The rows on all pages, as the firewall counts them: then the firewall pages and sorts. */
  itemsLength?: number
  /** Names the table for screen readers. */
  caption: string
  /** The row's detail view; a row is clickable only when this returns a location. */
  to?: (row: T) => RouteLocationRaw | undefined
  /** Called on a click on a row instead of opening its detail view. */
  onRowClick?: (row: T) => void
  /** Whether a row is the open record; by default its key is the route's `id`. */
  isCurrent?: (row: T) => boolean
  rowClass?: (row: T) => string | Record<string, boolean>
  loading?: boolean
  /** Rows can be chosen, each with a checkbox, and a click on a row chooses it. */
  selecting?: boolean
  /** `itemsLength` only says whether there is a next page: the footer leaves the total out. */
  openTotal?: boolean
}>()
/** The chosen rows' keys (`itemValue`), while `selecting`. */
const selected = defineModel<string[]>('selected', { default: () => [] })
const emit = defineEmits<{ 'update:options': [options: TableOptions] }>()

type CellScope = { item: T; value: unknown; index: number; to: RouteLocationRaw | undefined }
defineSlots<{
  /** A column's cells, by its key, for cells with markup: plain text needs none. */
  [cell: `item.${string}`]: (props: CellScope) => unknown
}>()

useDefaults()

const router = useRouter()
const currentId = useCurrentId()

const keyOf = (row: T) => String(row[props.itemValue])
const current = (row: T) =>
  props.isCurrent ? props.isCurrent(row) : keyOf(row) === currentId.value
const clickable = (row: T) =>
  props.selecting || props.onRowClick !== undefined || props.to?.(row) !== undefined
const navigates = computed(() => props.selecting || props.onRowClick || props.to)

/** Vuetify draws every cell as `<td>`: the row's name is a row header to screen readers. */
const columns = computed(() =>
  props.headers.map((header) =>
    header.rowHeader
      ? { ...header, cellProps: { ...(header.cellProps as object), role: 'rowheader' } }
      : header
  )
)

const rowProps = ({ item }: { item: T }) => ({
  class: [{ clickable: clickable(item), 'row-current': current(item) }, props.rowClass?.(item)],
  'aria-current': current(item) ? 'true' : undefined,
})

function onClick(
  event: Event,
  {
    item,
    internalItem,
    toggleSelect,
  }: { item: T; internalItem: never; toggleSelect: (item: never) => void }
) {
  if (!isRowClick(event)) return
  if (props.selecting) return toggleSelect(internalItem)
  if (props.onRowClick) return props.onRowClick(item)
  const target = props.to?.(item)
  if (target !== undefined) void router.push(target)
}

/** The slots the caller fills, but ours. */
const cellSlots = (slots: Record<string, unknown>) =>
  Object.keys(slots).filter((name) => name.startsWith('item.'))
</script>

<template>
  <component
    :is="itemsLength === undefined ? VDataTable : VDataTableServer"
    v-model="selected"
    class="data-table"
    :headers="columns"
    :items="items"
    :item-value="itemValue"
    :items-length="itemsLength"
    :loading="loading"
    :aria-busy="loading || undefined"
    :show-select="selecting"
    :page-text="openTotal ? '$vuetify.dataFooter.pageTextOpen' : undefined"
    :row-props="rowProps"
    v-on="navigates ? { 'click:row': onClick } : {}"
    @update:options="emit('update:options', $event)"
  >
    <template #caption>
      <caption class="d-sr-only">
        {{
          caption
        }}
      </caption>
    </template>
    <template
      v-for="name in cellSlots($slots)"
      #[name]="scope"
      :key="name"
    >
      <slot
        :name="name as `item.${string}`"
        v-bind="{ ...scope, to: to?.(scope.item) }"
      />
    </template>
    <!-- Only before the first rows: with rows, Vuetify keeps them under its progress line. -->
    <template
      v-if="items.length === 0"
      #loading
    >
      <v-skeleton-loader type="table-row@5" />
    </template>
    <!-- A list without entries never gets here (`TableContainer` says so instead). -->
    <template #no-data>
      <v-no-matches :text="$t('app.table.no_matches')" />
    </template>
  </component>
</template>

<style scoped>
.data-table.v-data-table--loading :deep(tbody) {
  opacity: 0.6;
}
</style>
