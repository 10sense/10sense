<script setup lang="ts" generic="T">
import type { RouteLocationRaw } from 'vue-router'
import { computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useLoadFailed, useLoadState } from '@/features/app/composables/useLoadState'
import { useTabLoadError } from '@/features/app/composables/useTabLoadError'
import { listPendingKey } from '../apiNotice'
import LoadError from '../LoadError.vue'
import { isRowClick } from '@/features/app/composables/rowClick'
import { useCurrentId } from '@/features/app/composables/useCurrentId'

/**
 * A list table with literal markup: the caller writes the header cells and
 * each row's cells. A click on a row (not on a control in it) opens its detail
 * view; the row's own link does the same for keyboard and screen-reader users.
 */
const props = withDefaults(
  defineProps<{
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
    /** Rows that can be on or off: an off row is faded (its `RowLink` takes `enabled` too). */
    rowEnabled?: (row: T) => boolean
    /** Attributes and event handlers for a row's `<tr>`. */
    rowAttrs?: (row: T) => Record<string, unknown>
    loading?: boolean
    /**
     * The rows did not load; by default, whether the tab's or the frame's load failed. No table
     * then, also of rows from before: in its place why, where the tab or the frame knows.
     */
    failed?: boolean
    /** Shown below the table when there are no rows and nothing is loading. */
    emptyText?: string
    /** The column headers are read out but not shown, for a table that a heading names. */
    headerHidden?: boolean
  }>(),
  // Not false when left out: the tab's state then.
  { failed: undefined }
)

defineSlots<{
  /** The `<th scope="col">` cells. */
  header(): unknown
  /**
   * One row's cells: a `<th scope="row">` and `<td>`s. `to` is the row's
   * detail location, if it has one, for its `RowLink`.
   */
  row(props: { row: T; to: RouteLocationRaw | undefined }): unknown
  /** Instead of `emptyText`, when there are no rows and nothing is loading: an `EmptyState`. */
  empty?(): unknown
}>()

/** Of the placeholder rows, in per cent. */
const PLACEHOLDERS = [85, 70, 78, 60, 72]

/** Its frame waits for the list's first answer (`TableContainer`): placeholder rows, whatever `loading` says. */
const pending = inject(listPendingKey, undefined)
const isLoading = computed(() => props.loading || pending?.value || false)
const loaded = useLoadState(
  isLoading,
  () => props.rows.length > 0,
  () => props.failed
)
const state = computed(() =>
  pending?.value && loaded.value !== 'failed' ? 'placeholder' : loaded.value
)

const hasFailed = useLoadFailed(() => props.failed)
const loadError = useTabLoadError(() => hasFailed.value)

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
      class="d-sr-only"
      role="status"
      >{{ isLoading ? $t('common.loading') : '' }}</span
    >
    <LoadError
      :error="loadError.error.value"
      :retry="loadError.retry.value"
    />
    <!-- The line of a table that loads again, as `v-data-table` has it (`DataTable`). -->
    <div
      v-if="!hasFailed"
      class="position-relative"
    >
      <v-progress-linear
        absolute
        indeterminate
        :active="state === 'reloading'"
        height="2"
        aria-hidden="true"
      />
      <v-table :aria-busy="isLoading || undefined">
        <caption class="d-sr-only">
          {{
            caption
          }}
        </caption>
        <thead :class="{ 'd-sr-only': headerHidden }">
          <tr>
            <slot name="header" />
          </tr>
        </thead>
        <!-- Placeholder rows until there are rows; then the rows dimmed, under a progress line. -->
        <tbody
          v-if="state === 'placeholder'"
          aria-hidden="true"
        >
          <tr
            v-for="width in PLACEHOLDERS"
            :key="width"
          >
            <td colspan="100">
              <v-skeleton-loader
                type="text"
                :width="`${width}%`"
              />
            </td>
          </tr>
        </tbody>
        <tbody
          v-else
          :class="{ reloading: state === 'reloading' }"
        >
          <tr
            v-for="row in rows"
            :key="rowKey(row)"
            v-bind="rowAttrs?.(row)"
            :class="[
              {
                'cursor-pointer': clickable(row),
                'row-current': current(row),
                'text-medium-emphasis': rowEnabled?.(row) === false,
              },
              rowClass?.(row),
            ]"
            :aria-current="current(row) ? 'true' : undefined"
            @click="handleClick(row, $event)"
          >
            <slot
              name="row"
              :row="row"
              :to="to?.(row)"
            />
          </tr>
        </tbody>
      </v-table>
    </div>
    <template v-if="state === 'empty'">
      <slot name="empty">
        <p
          v-if="emptyText"
          class="text-medium-emphasis mt-3 mb-0"
        >
          {{ emptyText }}
        </p>
      </slot>
    </template>
  </div>
</template>
