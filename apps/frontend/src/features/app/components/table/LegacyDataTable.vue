<script setup lang="ts" generic="T extends object">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { BTh } from 'bootstrap-vue-next'
import ListTable from './ListTable.vue'
import SortHeader from './SortHeader.vue'
import TablePager from './TablePager.vue'
import type { DataTableState } from './useDataTable'

/**
 * Prototype only: the tanstack table, until step 5 moves its callers to `DataTable`.
 * A `ListTable` with sorting and pages, of what `useDataTable` returns. Its
 * column picker goes in the `TableToolbar` above it.
 */
const props = defineProps<{
  table: DataTableState<T>
  /** Names the table for screen readers. */
  caption: string
  /** As in `ListTable`. */
  to?: (row: T) => RouteLocationRaw | undefined
  rowClass?: (row: T) => string | Record<string, boolean>
  /** Instead of `to`, e.g. to select the row while managing (as in `ListTable`). */
  onRowClick?: (row: T) => void
  loading?: boolean
  emptyText?: string
  /** Rows shown under a row, e.g. its aliases: they keep to it through sorting and pages. */
  children?: (row: T) => readonly T[]
  /** The total is only known to be at least that: the pager does not say it. */
  openTotal?: boolean
}>()

defineSlots<{
  /** One cell, by its column's id: a `<BTh scope="row">` or a `<BTd>`. */
  cell(props: { id: string; row: T; to: RouteLocationRaw | undefined }): unknown
  /** As in `ListTable`. */
  empty?(): unknown
  /** A header cell before the columns, e.g. "select all" while managing. */
  headStart?(): unknown
  /** A cell before the row's columns, e.g. its checkbox while managing. */
  rowStart?(props: { row: T }): unknown
}>()

const rows = computed(() =>
  props.children
    ? props.table.rows.flatMap((row) => [row, ...(props.children?.(row) ?? [])])
    : props.table.rows
)
</script>

<template>
  <div>
    <ListTable
      :caption="caption"
      :rows="rows"
      :row-key="table.rowKey"
      :to="to"
      :row-class="rowClass"
      :on-row-click="onRowClick"
      :loading="loading"
      :empty-text="emptyText"
    >
      <template #header>
        <slot name="headStart" />
        <template
          v-for="heading in table.headings"
          :key="heading.id"
        >
          <SortHeader
            v-if="heading.sortable"
            :sorted="heading.sorted"
            @sort="table.sortBy(heading.id)"
          >
            {{ heading.label }}
          </SortHeader>
          <BTh
            v-else
            scope="col"
            >{{ heading.label }}</BTh
          >
        </template>
      </template>
      <template #row="{ row, to: target }">
        <slot
          name="rowStart"
          :row="row"
        />
        <template
          v-for="heading in table.headings"
          :key="heading.id"
        >
          <slot
            :id="heading.id"
            name="cell"
            :row="row"
            :to="target"
          />
        </template>
      </template>
      <template
        v-if="$slots.empty"
        #empty
      >
        <slot name="empty" />
      </template>
    </ListTable>
    <TablePager
      :page="table.page"
      :page-size="table.pageSize"
      :total="table.total"
      :open-total="openTotal"
      @update:page="table.setPage"
      @update:page-size="table.setPageSize"
    />
  </div>
</template>
