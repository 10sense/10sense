import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'
import type { DataTableHeader } from 'vuetify'

/**
 * A `DataTable` column: a Vuetify header, written as `v-data-table` takes it.
 * `key` is the field's name as the firewall gives it, which is also what a
 * firewall-sorted table sends back to sort by. `value` derives what is shown
 * and sorted by, when that isn't the field itself.
 */
export type DataColumn<T> = DataTableHeader<T> & {
  key: string
  title: string
  /** The row's name (e.g. its SID or host): a row header to screen readers, and always shown. */
  rowHeader?: boolean
  /** Not shown until chosen in the column picker. */
  hidden?: boolean
}

/** What `ColumnPicker` (through `TableToolbar`) shows and changes. */
export interface ColumnChoice {
  /** The columns to choose from: all but the row header. */
  readonly columns: { id: string; label: string; shown: boolean }[]
  /** The columns shown are the default ones. */
  readonly isDefault: boolean
  toggleColumn: (id: string, shown: boolean) => void
  resetColumns: () => void
}

export interface ColumnState<T> extends ColumnChoice {
  /** The columns shown, for `DataTable`'s `headers`. */
  readonly headers: DataColumn<T>[]
}

/**
 * The columns a `DataTable` shows, and the column picker's choice of them.
 * Vuetify has no hidden header: a hidden column is left out of `headers`.
 */
export function useColumns<T>(columns: MaybeRefOrGetter<DataColumn<T>[]>): ColumnState<T> {
  const all = computed(() => toValue(columns))
  /** The user's choices, by key; a column not in here is as its `hidden` says. */
  const chosen = ref<Record<string, boolean>>({})
  const shown = (column: DataColumn<T>) =>
    column.rowHeader === true || (chosen.value[column.key] ?? !column.hidden)

  return {
    get headers() {
      return all.value.filter(shown)
    },
    get columns() {
      return all.value
        .filter((column) => !column.rowHeader)
        .map((column) => ({ id: column.key, label: column.title, shown: shown(column) }))
    },
    get isDefault() {
      return all.value.every((column) => shown(column) === (column.rowHeader || !column.hidden))
    },
    toggleColumn(id, on) {
      chosen.value = { ...chosen.value, [id]: on }
    },
    resetColumns() {
      chosen.value = {}
    },
  }
}
