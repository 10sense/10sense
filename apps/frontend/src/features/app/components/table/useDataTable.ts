import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import {
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnDef,
} from '@tanstack/vue-table'

const features = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})

export interface DataColumn<T> {
  id: string
  label: string
  /** What to sort by. */
  value: (row: T) => string | number
  /** Always shown. */
  fixed?: boolean
  /** Not shown until chosen. */
  hidden?: boolean
  /** The column cannot be sorted by, e.g. one the firewall does not sort. */
  unsortable?: boolean
}

/** What `DataTable` and `TableToolbar` show and change. */
export interface DataTableState<T> {
  /** The columns shown. */
  readonly headings: {
    id: string
    label: string
    sorted: false | 'asc' | 'desc'
    sortable: boolean
  }[]
  /** The rows of this page. */
  readonly rows: T[]
  rowKey: (row: T) => string
  /** The number of rows on all pages. */
  readonly total: number
  /** Counts from 1. */
  readonly page: number
  readonly pageSize: number
  /** The columns to choose from. */
  readonly columns: { id: string; label: string; shown: boolean }[]
  /** The columns shown are the default ones. */
  readonly isDefault: boolean
  /** Sorts by a column: up, then down, then not. */
  sortBy: (id: string) => void
  setPage: (page: number) => void
  setPageSize: (size: number) => void
  toggleColumn: (id: string, shown: boolean) => void
  resetColumns: () => void
  /** Back to the default columns, unsorted, on the first page. */
  reset: () => void
  /** The column sorted by, for a server that sorts. */
  readonly sort: { id: string; desc: boolean } | null
}

/**
 * For rows the firewall pages and sorts itself: `rows` is the page it gave,
 * `total` the rows on all its pages. The caller asks for the page and order
 * that `page`, `pageSize` and `sort` say.
 */
export interface ServerPaging {
  total: MaybeRefOrGetter<number>
}

/**
 * Sorting, paging and choosing the columns of rows that are all loaded; or,
 * with `server`, of one page of rows that the firewall sorts and pages.
 */
export function useDataTable<T extends object>(options: {
  rows: MaybeRefOrGetter<readonly T[]>
  columns: MaybeRefOrGetter<DataColumn<T>[]>
  rowKey: (row: T) => string
  server?: ServerPaging
}): DataTableState<T> {
  const { server } = options
  const columns = computed(() => toValue(options.columns))
  const rows = computed(() => toValue(options.rows))
  const byId = computed(() => new Map(columns.value.map((column) => [column.id, column])))
  const labelOf = (id: string) => byId.value.get(id)?.label ?? ''
  const isHidden = (id: string) => byId.value.get(id)?.hidden ?? false
  const defaultColumns = () =>
    Object.fromEntries(columns.value.map(({ id, hidden }) => [id, !hidden]))

  const table = useTable<typeof features, T>({
    features,
    data: rows,
    columns: computed(() =>
      columns.value.map(
        ({ id, value, fixed, unsortable }): ColumnDef<typeof features, T> => ({
          id,
          accessorFn: value,
          enableHiding: !fixed,
          enableSorting: !unsortable,
        })
      )
    ),
    getRowId: options.rowKey,
    defaultColumn: { sortFn: 'alphanumeric', sortDescFirst: false },
    enableMultiSort: false,
    manualPagination: !!server,
    manualSorting: !!server,
    initialState: {
      columnVisibility: defaultColumns(),
      pagination: { pageIndex: 0, pageSize: 25 },
    },
  })
  const resetColumns = () => table.setColumnVisibility(defaultColumns())

  return {
    get headings() {
      return table.getVisibleLeafColumns().map((column) => ({
        id: column.id,
        label: labelOf(column.id),
        sorted: column.getIsSorted(),
        sortable: column.getCanSort(),
      }))
    },
    get rows() {
      return table.getRowModel().rows.map((row) => row.original)
    },
    rowKey: options.rowKey,
    get total() {
      return server ? toValue(server.total) : rows.value.length
    },
    get page() {
      return table.atoms.pagination.get().pageIndex + 1
    },
    get pageSize() {
      return table.atoms.pagination.get().pageSize
    },
    get columns() {
      return table
        .getAllLeafColumns()
        .filter((column) => column.getCanHide())
        .map((column) => ({
          id: column.id,
          label: labelOf(column.id),
          shown: column.getIsVisible(),
        }))
    },
    get isDefault() {
      return table
        .getAllLeafColumns()
        .every((column) => column.getIsVisible() !== isHidden(column.id))
    },
    sortBy: (id) => table.getColumn(id)?.toggleSorting(),
    setPage: (page) => table.setPageIndex(page - 1),
    setPageSize: (size) => table.setPageSize(size),
    toggleColumn: (id, shown) => table.getColumn(id)?.toggleVisibility(shown),
    resetColumns,
    reset() {
      table.resetSorting(true)
      table.resetPagination()
      resetColumns()
    },
    get sort() {
      const [first] = table.atoms.sorting.get()
      return first ? { id: first.id, desc: first.desc } : null
    },
  }
}
