/** `DataTable`'s groups (`groupBy`), as Vuetify gives them to its `group-header` slot. */

export interface RowGroup<T> {
  id: string
  /** The value the group's rows share. */
  value: unknown
  items: { raw: T }[]
}

export interface GroupHeaderScope<T> {
  item: RowGroup<T>
  /** The columns, the group toggle's (`data-table-group`) first. */
  columns: { key: string | null }[]
  isGroupOpen: (group: RowGroup<T>) => boolean
  toggleGroup: (group: RowGroup<T>) => void
}
