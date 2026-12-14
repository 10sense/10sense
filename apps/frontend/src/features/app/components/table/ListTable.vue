<script setup lang="ts" generic="T">
import type { RouteLocationRaw } from 'vue-router'
import { useRouter } from 'vue-router'
import { useLoadState } from '@/features/app/composables/useLoadState'
import { BPlaceholder, BTableSimple, BTbody, BTd, BThead, BTr } from 'bootstrap-vue-next'
import { isRowClick } from '@/features/app/composables/rowClick'
import { useCurrentId } from '@/features/app/composables/useCurrentId'

/**
 * A list table with literal markup: the caller writes the header cells and
 * each row's cells. A click on a row (not on a control in it) opens its detail
 * view; the row's own link does the same for keyboard and screen-reader users.
 */
const props = defineProps<{
  /** Names the table for screen readers. */
  caption: string
  rows: readonly T[]
  rowKey: (row: T) => string
  /** The row's detail view; a row is clickable only when this returns a location. */
  to?: (row: T) => RouteLocationRaw | undefined
  /** Called on a click on a row instead of opening its detail view; makes rows clickable. */
  onRowClick?: (row: T) => void
  /** Whether a row is the open record; by default its key is the route's `id`. */
  isCurrent?: (row: T) => boolean
  /** Classes for a row's `<tr>`. */
  rowClass?: (row: T) => string | Record<string, boolean>
  /** Attributes and event handlers for a row's `<tr>`. */
  rowAttrs?: (row: T) => Record<string, unknown>
  loading?: boolean
  /** Shown below the table when there are no rows and nothing is loading. */
  emptyText?: string
  /** The column headers are read out but not shown, for a table that a heading names. */
  headerHidden?: boolean
}>()

defineSlots<{
  /** The `<BTh scope="col">` cells. */
  header(): unknown
  /**
   * One row's cells: a `<BTh scope="row">` and `<BTd>`s. `to` is the row's
   * detail location, if it has one, for its `RowLink`.
   */
  row(props: { row: T; to: RouteLocationRaw | undefined }): unknown
  /** Instead of `emptyText`, when there are no rows and nothing is loading: an `EmptyState`. */
  empty?(): unknown
}>()

/** Of the placeholder rows, in per cent. */
const PLACEHOLDERS = [85, 70, 78, 60, 72]

const state = useLoadState(
  () => props.loading,
  () => props.rows.length > 0
)

const router = useRouter()
const currentId = useCurrentId()

const current = (row: T) =>
  props.isCurrent ? props.isCurrent(row) : props.rowKey(row) === currentId.value

function clickable(row: T): boolean {
  return props.onRowClick !== undefined || props.to?.(row) !== undefined
}

function handleClick(row: T, event: Event) {
  if (!isRowClick(event)) return
  if (props.onRowClick) {
    props.onRowClick(row)
    return
  }
  const target = props.to?.(row)
  if (target !== undefined) void router.push(target)
}
</script>

<template>
  <div>
    <span
      class="visually-hidden"
      role="status"
      >{{ loading ? $t('common.loading') : '' }}</span
    >
    <BTableSimple
      hover
      class="align-middle mb-0"
      :aria-busy="loading === true || undefined"
    >
      <caption class="visually-hidden">
        {{
          caption
        }}
      </caption>
      <BThead :class="{ 'visually-hidden': headerHidden }">
        <BTr><slot name="header" /></BTr>
      </BThead>
      <!-- Placeholder rows until there are rows; then the rows dimmed. -->
      <BTbody
        v-if="state === 'placeholder'"
        aria-hidden="true"
      >
        <BTr
          v-for="width in PLACEHOLDERS"
          :key="width"
        >
          <BTd colspan="100">
            <BPlaceholder
              animation="glow"
              :width="width"
            />
          </BTd>
        </BTr>
      </BTbody>
      <BTbody
        v-else
        :class="{ reloading: state === 'reloading' }"
      >
        <BTr
          v-for="row in rows"
          :key="rowKey(row)"
          v-bind="rowAttrs?.(row)"
          :class="[{ clickable: clickable(row), 'table-active': current(row) }, rowClass?.(row)]"
          :aria-current="current(row) ? 'true' : undefined"
          @click="handleClick(row, $event)"
        >
          <slot
            name="row"
            :row="row"
            :to="to?.(row)"
          />
        </BTr>
      </BTbody>
    </BTableSimple>
    <template v-if="state === 'empty'">
      <slot name="empty">
        <p
          v-if="emptyText"
          class="text-body-secondary mt-3 mb-0"
        >
          {{ emptyText }}
        </p>
      </slot>
    </template>
  </div>
</template>
