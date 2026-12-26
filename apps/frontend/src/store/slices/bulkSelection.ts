import { reactive, watch, type MaybeRefOrGetter, toValue } from 'vue'

export interface BulkSelectionSlice<Row> {
  /** The chosen rows' ids, in the order they were chosen. */
  ids: string[]
  /** Selected rows that are currently visible. */
  rows: Row[]
  /** Every visible row is selected (and there is one). */
  allSelected: boolean
  /** Some, but not all, visible rows are selected. */
  someSelected: boolean
  clear(): void
  set(id: string, on: boolean): void
  /** Selects, or clears, every visible row. */
  setAll(on: boolean): void
}

/** Rows of a list chosen for a bulk action, among `visibleRows`; ids that leave it are dropped. */
export function bulkSelectionSlice<Row>(
  visibleRows: MaybeRefOrGetter<Row[]>,
  rowId: (row: Row) => string
): BulkSelectionSlice<Row> {
  const state = reactive({
    ids: [] as string[],
    get rows(): Row[] {
      const visible = toValue(visibleRows)
      return visible.filter((row) => state.ids.includes(rowId(row)))
    },
    get allSelected(): boolean {
      const visible = toValue(visibleRows)
      return visible.length > 0 && visible.every((row) => state.ids.includes(rowId(row)))
    },
    get someSelected(): boolean {
      return state.rows.length > 0 && !state.allSelected
    },
    clear() {
      state.ids = []
    },
    set(id: string, on: boolean) {
      const without = state.ids.filter((i) => i !== id)
      state.ids = on ? [...without, id] : without
    },
    setAll(on: boolean) {
      state.ids = on ? toValue(visibleRows).map(rowId) : []
    },
  }) as unknown as BulkSelectionSlice<Row>
  watch(
    () => toValue(visibleRows).map(rowId),
    (visible) => {
      const keep = state.ids.filter((id) => visible.includes(id))
      if (keep.length !== state.ids.length) state.ids = keep
    },
    { flush: 'sync' }
  )
  return state
}
