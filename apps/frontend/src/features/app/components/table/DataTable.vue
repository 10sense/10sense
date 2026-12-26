<script setup lang="ts" generic="T extends object">
import { computed, inject, mergeProps, ref, watch } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useDefaults } from 'vuetify'
import { VDataTable, VDataTableServer, VDataTableVirtual } from 'vuetify/components/VDataTable'
import type { TableOptions } from '@/lib/api'
import { isRowClick } from '@/features/app/composables/rowClick'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import { useLoadFailed } from '@/features/app/composables/useLoadState'
import { useTabLoadError } from '@/features/app/composables/useTabLoadError'
import { listPendingKey } from '../apiNotice'
import LoadError from '../LoadError.vue'
import type { DataColumn } from './useColumns'
import type { GroupHeaderScope, RowGroup } from './rowGroup'
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'

/**
 * A list as a Vuetify data table, sorted and paged. With `itemsLength`, the
 * firewall pages and sorts it (`v-data-table-server`): `items` is one page,
 * and `update:options` asks for the next. Without, `items` is the whole list;
 * `virtual` shows it all, unpaged (`v-data-table-virtual`), for short lists.
 * `groupBy` groups the rows, open at first but for `groupClosed`'s, each under its head: the row
 * `groupHead` picks, drawn with the cells of any other row as the group's
 * header row, with the toggle that opens and closes it. The other rows' names
 * are indented under it. A group with no rows but its head shows `group-empty`.
 * A group without a head is headed by its title (`group-title`, by default
 * its value) across the row.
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
  /** Rows that can be on or off: an off row is faded (its `RowLink` takes `enabled` too). */
  rowEnabled?: (row: T) => boolean
  /** More attributes and handlers for a row's `<tr>` (e.g. `useRowCard().rowAttrs`). */
  rowAttrs?: (row: T) => Record<string, unknown>
  loading?: boolean
  /** Rows can be chosen, each with a checkbox, and a click on a row chooses it. */
  selecting?: boolean
  /** What select-all chooses: the rows on this page (by default), or on every page. */
  selectStrategy?: 'page' | 'all'
  /** `itemsLength` only says whether there is a next page: the footer leaves the total out. */
  openTotal?: boolean
  /** The whole list, unpaged: no footer. Not with `itemsLength`. */
  virtual?: boolean
  /**
   * The field the rows are grouped by. The groups are in its order, so for
   * another order group by a field that sorts so (e.g. the head's index).
   */
  groupBy?: keyof T & string
  /** Whether a row is its group's head. A group without one is headed by its value. */
  groupHead?: (row: T) => boolean
  /** Names a group's toggle for screen readers: by default, after the head's row header. */
  groupLabel?: (head: T | undefined, value: unknown) => string
  /** The groups that start closed, by value (e.g. the firewall's own rules). */
  groupClosed?: (value: unknown) => boolean
  /**
   * Every group's value, also of the groups no row of `items` is in (e.g.
   * hidden by a search): a group is forgotten only when it goes from these.
   * By default, the groups of `items`.
   */
  groupValues?: readonly string[]
}>()
/** The chosen rows' keys (`itemValue`), while `selecting`. */
const selected = defineModel<string[]>('selected', { default: () => [] })
const emit = defineEmits<{ 'update:options': [options: TableOptions] }>()

type CellScope = { item: T; value: unknown; index: number; to: RouteLocationRaw | undefined }
defineSlots<{
  /** A column's cells, by its key, for cells with markup: plain text needs none. */
  [cell: `item.${string}`]: (props: CellScope) => unknown
  /** Under a group with no rows but its head, while open. */
  'group-empty'?: (props: { head: T | undefined }) => unknown
  /** The title of a group without a head; by default its value. */
  'group-title'?: (props: { value: unknown }) => unknown
}>()

useDefaults()

// The table is not the only root: the error of a load that failed is in its place.
defineOptions({ inheritAttrs: false })

/** The tab's or the frame's load failed: why, in place of the table, also of rows from before. */
const hasFailed = useLoadFailed()
const loadError = useTabLoadError(() => hasFailed.value)
/** Its frame waits for the list's first answer (`TableContainer`): placeholder rows, whatever `loading` says. */
const pending = inject(listPendingKey, undefined)
const isLoading = computed(() => props.loading || pending?.value || false)

const router = useRouter()
const currentId = useCurrentId()

const keyOf = (row: T) => String(row[props.itemValue])
const current = (row: T) =>
  props.isCurrent ? props.isCurrent(row) : keyOf(row) === currentId.value
/** While `selecting`, a row that `item-selectable` rules out does nothing. */
const clickable = (row: T, selectable = true) =>
  props.selecting ? selectable : props.onRowClick !== undefined || props.to?.(row) !== undefined
const navigates = computed(() => props.selecting || props.onRowClick || props.to)

/**
 * Vuetify draws every cell as `<td>`: the row's name is a row header to screen
 * readers. Grouped, the group toggle's column comes first; ours, as Vuetify's
 * own is titled "Group", in English.
 */
const columns = computed(() => [
  // Its toggle snug against the row's name: no padding after it.
  ...(props.groupBy
    ? [
        {
          key: 'data-table-group',
          title: '',
          sortable: false,
          width: 0,
          headerProps: { class: 'pe-0' },
          cellProps: { class: 'pe-0' },
        },
      ]
    : []),
  ...props.headers.map((header) =>
    header.rowHeader
      ? { ...header, cellProps: { ...(header.cellProps as object), role: 'rowheader' } }
      : header
  ),
])

const table = computed(() =>
  props.itemsLength !== undefined
    ? VDataTableServer
    : props.virtual
      ? VDataTableVirtual
      : VDataTable
)
/** What only the paged tables take. */
const paging = computed(() =>
  props.virtual && props.itemsLength === undefined
    ? {}
    : {
        itemsLength: props.itemsLength,
        pageText: props.openTotal ? '$vuetify.dataFooter.pageTextOpen' : undefined,
      }
)
/**
 * The open groups, by value (Vuetify's `opened`, its ids our `groupKey`): a
 * group that appears opens, unless `groupClosed`; one that goes (from
 * `groupValues`) is forgotten, so it is as new when it comes back. Vuetify's
 * `openAll` would open them all.
 */
const opened = ref<string[]>([])
const groupValues = computed(() =>
  !props.groupBy
    ? []
    : (props.groupValues ?? [
        ...new Set(props.items.map((row) => String(row[props.groupBy as keyof T]))),
      ])
)
watch(
  groupValues,
  (now, before = []) => {
    const added = now.filter((value) => !before.includes(value) && !props.groupClosed?.(value))
    opened.value = [...opened.value.filter((value) => now.includes(value)), ...added]
  },
  { immediate: true }
)
const grouping = computed(() =>
  props.groupBy
    ? {
        groupBy: [{ key: props.groupBy, order: 'asc' as const }],
        groupKey: ({ value }: { value: unknown }) => String(value),
        opened: opened.value,
        'onUpdate:opened': (ids: string[]) => (opened.value = ids),
      }
    : {}
)

const isHead = (row: T) => props.groupBy !== undefined && props.groupHead?.(row) === true
/** A row's attributes: those of its `<tr>`, and of its group's header row if it heads one. */
const rowAttrsOf = (item: T, selectable?: boolean) =>
  mergeProps(
    {
      class: [
        {
          'cursor-pointer': clickable(item, selectable),
          'row-current': current(item),
          'text-medium-emphasis': props.rowEnabled?.(item) === false,
        },
        props.rowClass?.(item),
      ],
      'aria-current': current(item) ? 'true' : undefined,
    },
    props.rowAttrs?.(item) ?? {}
  )
/** A head's own row is hidden: it is its group's header row. */
const rowProps = ({ item, internalItem }: { item: T; internalItem: { selectable: boolean } }) =>
  isHead(item)
    ? mergeProps(rowAttrsOf(item), { class: 'd-none' })
    : rowAttrsOf(item, internalItem.selectable)

/** A group's head, and its other rows. */
const headOf = (group: RowGroup<T>) => group.items.find(({ raw }) => isHead(raw))?.raw
const restOf = (group: RowGroup<T>) => group.items.filter(({ raw }) => !isHead(raw))

const header = (key: string | null) => props.headers.find((column) => column.key === key)
/** Where a group without a head's title starts: after the group toggle, to the end. */
const titleIndex = (shown: readonly { key: string | null }[]) =>
  shown.findIndex((column) => column.key === 'data-table-group') + 1
/** A head's cell as Vuetify would show it: the column's `value`, or the field. */
function valueOf(row: T, column: DataColumn<T>): unknown {
  const { value } = column
  if (typeof value === 'function') return (value as (row: T) => unknown)(row)
  return (row as Record<string, unknown>)[typeof value === 'string' ? value : column.key]
}
function cellPropsOf(row: T, column: DataColumn<T>) {
  const cellProps = column.cellProps as unknown
  return typeof cellProps === 'function'
    ? (cellProps as (scope: object) => object)({ item: row, column, value: valueOf(row, column) })
    : (cellProps as object | undefined)
}

function toggleLabel(group: RowGroup<T>) {
  const head = headOf(group)
  if (props.groupLabel) return props.groupLabel(head, group.value)
  const name = props.headers.find((column) => column.rowHeader)
  return String(head && name ? valueOf(head, name) : group.value)
}

/** A click on a head's header row, as on any row: but its toggle's. */
function onHeadClick(event: Event, group: RowGroup<T>) {
  const head = headOf(group)
  if (!head || !isRowClick(event)) return
  if (props.onRowClick) return props.onRowClick(head)
  const target = props.to?.(head)
  if (target !== undefined) void router.push(target)
}

function onClick(
  event: Event,
  {
    item,
    internalItem,
    toggleSelect,
  }: {
    item: T
    internalItem: { selectable: boolean }
    toggleSelect: (item: { selectable: boolean }) => void
  }
) {
  if (!isRowClick(event)) return
  // Vuetify's toggle selects even a row `item-selectable` rules out.
  if (props.selecting) return internalItem.selectable && toggleSelect(internalItem)
  if (props.onRowClick) return props.onRowClick(item)
  const target = props.to?.(item)
  if (target !== undefined) void router.push(target)
}

/** A row's name, for its checkbox: its row header's text, else its key. */
function rowName(row: T): string {
  const name = props.headers.find((column) => column.rowHeader)
  return name ? String(valueOf(row, name)) : keyOf(row)
}

/** The slots the caller fills, but ours. */
const cellSlots = (slots: Record<string, unknown>) =>
  Object.keys(slots).filter((name) => name.startsWith('item.'))
</script>

<template>
  <LoadError
    :error="loadError.error.value"
    :retry="loadError.retry.value"
  />
  <!-- Hidden, not gone, when the load failed: the firewall's page is asked for from here. -->
  <component
    :is="table"
    v-show="!hasFailed"
    v-model="selected"
    class="data-table"
    :class="{ 'data-table--grouped': groupBy }"
    v-bind="{ ...$attrs, ...paging, ...grouping }"
    :headers="columns"
    :items="items"
    :item-value="itemValue"
    :loading="isLoading"
    :aria-busy="isLoading || undefined"
    :show-select="selecting"
    :select-strategy="selectStrategy"
    :select-all-label="selectStrategy === 'all' ? $t('app.table.select_all') : undefined"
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
    <!-- Vuetify's own checkbox, but named after its row: Vuetify names them all "Select row".
         The click passes the event, as Vuetify's does, for shift-click ranges. -->
    <template #item.data-table-select="{ item, internalItem, index, isSelected, toggleSelect }">
      <v-checkbox-btn
        :aria-label="$t('app.table.select_row', { name: rowName(item) })"
        :disabled="!internalItem.selectable"
        :model-value="isSelected([internalItem])"
        @click.stop="toggleSelect(internalItem, index, $event)"
      />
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
    <template
      v-if="groupBy"
      #group-header="scope"
    >
      <template
        v-for="{ item: group, columns: shown, isGroupOpen, toggleGroup } in [
          scope as unknown as GroupHeaderScope<T>,
        ]"
        :key="group.id"
      >
        <tr
          v-bind="headOf(group) ? rowAttrsOf(headOf(group)!) : {}"
          class="v-data-table-group-header-row group-head"
          @click="onHeadClick($event, group)"
        >
          <template
            v-for="(column, index) in shown"
            :key="column.key ?? ''"
          >
            <td
              v-if="column.key === 'data-table-group'"
              class="pe-0"
            >
              <v-btn
                :icon="isGroupOpen(group) ? mdiChevronDown : mdiChevronRight"
                variant="text"
                size="small"
                :aria-expanded="isGroupOpen(group) ? 'true' : 'false'"
                :aria-label="toggleLabel(group)"
                @click="toggleGroup(group)"
              />
            </td>
            <template v-else-if="!headOf(group)">
              <th
                v-if="index === titleIndex(shown)"
                scope="row"
                :colspan="shown.length - index"
              >
                <slot
                  name="group-title"
                  :value="group.value"
                  >{{ group.value }}</slot
                >
              </th>
              <td v-else-if="index < titleIndex(shown)" />
            </template>
            <template v-else-if="header(column.key)">
              <th
                v-if="header(column.key)!.rowHeader"
                scope="row"
                v-bind="headOf(group) ? cellPropsOf(headOf(group)!, header(column.key)!) : {}"
              >
                <slot
                  v-if="headOf(group) && $slots[`item.${column.key}`]"
                  :name="`item.${column.key}` as `item.${string}`"
                  :item="headOf(group)!"
                  :value="valueOf(headOf(group)!, header(column.key)!)"
                  :index="-1"
                  :to="to?.(headOf(group)!)"
                />
                <template v-else-if="headOf(group)">{{
                  valueOf(headOf(group)!, header(column.key)!)
                }}</template>
                <template v-else>{{ group.value }}</template>
              </th>
              <td
                v-else
                v-bind="headOf(group) ? cellPropsOf(headOf(group)!, header(column.key)!) : {}"
              >
                <template v-if="headOf(group)">
                  <slot
                    v-if="$slots[`item.${column.key}`]"
                    :name="`item.${column.key}` as `item.${string}`"
                    :item="headOf(group)!"
                    :value="valueOf(headOf(group)!, header(column.key)!)"
                    :index="-1"
                    :to="to?.(headOf(group)!)"
                  />
                  <template v-else>{{ valueOf(headOf(group)!, header(column.key)!) }}</template>
                </template>
              </td>
            </template>
            <td v-else />
          </template>
        </tr>
        <tr v-if="$slots['group-empty'] && isGroupOpen(group) && restOf(group).length === 0">
          <td class="pe-0" />
          <td
            :colspan="shown.length - 1"
            class="group-empty"
          >
            <slot
              name="group-empty"
              :head="headOf(group)"
            />
          </td>
        </tr>
      </template>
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
      <v-no-matches
        v-if="!hasFailed && !pending"
        :text="$t('app.table.no_matches')"
      />
    </template>
  </component>
</template>

<style scoped>
/* CSS kept: v-data-table has no props for these, and its cells are its own.
   Grouped: the column after the group toggle starts right after it, and the
   rows' names are indented under their head's. */
.data-table--grouped :deep(tr > :nth-child(2)) {
  padding-inline-start: 0;
}
.data-table--grouped :deep(tbody tr:not(.group-head) > [role='rowheader']),
.data-table--grouped :deep(tbody td.group-empty) {
  padding-inline-start: 1.5rem;
}
/* As `.reloading` (main.css), which cannot be put on the table's own tbody. */
.data-table.v-data-table--loading :deep(tbody) {
  opacity: 0.5;
  transition: opacity 0.2s;
}
</style>
