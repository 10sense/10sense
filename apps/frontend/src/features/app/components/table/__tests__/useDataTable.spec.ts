import { describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useDataTable } from '../useDataTable'

interface Row {
  id: string
  ms: string
}

const setup = (count: number) => {
  const rows = ref<Row[]>(
    Array.from({ length: count }, (_, i) => ({ id: `r${i}`, ms: `${count - i} ms` }))
  )
  const table = effectScope().run(() =>
    useDataTable<Row>({
      rows,
      columns: [
        { id: 'id', label: 'Id', value: (row) => row.id, fixed: true },
        { id: 'ms', label: 'Time', value: (row) => row.ms },
        { id: 'extra', label: 'Extra', value: () => '', hidden: true },
      ],
      rowKey: (row) => row.id,
    })
  )!
  const shown = () => table.rows.map((row) => row.ms)
  const headings = () => table.headings.map(({ id }) => id)
  return { rows, table, shown, headings }
}

describe('useDataTable', () => {
  it('shows one page of rows', () => {
    const { table, shown } = setup(30)
    expect(shown()).toHaveLength(25)
    table.setPage(2)
    expect(shown()).toHaveLength(5)
    expect([table.page, table.total]).toEqual([2, 30])
  })

  it('sorts all rows, with numbers in order, then pages', () => {
    const { table, shown } = setup(30)
    table.sortBy('ms')
    expect(shown().slice(0, 3)).toEqual(['1 ms', '2 ms', '3 ms'])
    table.sortBy('ms')
    expect(shown()[0]).toBe('30 ms')
  })

  it('goes back to the first page when the rows change', async () => {
    const { rows, table, shown } = setup(30)
    table.setPage(2)
    expect(shown()).toHaveLength(5)
    rows.value = rows.value.slice(0, 3)
    await nextTick()
    // Reading the new rows is what resets the page, just after.
    shown()
    await nextTick()
    expect(shown()).toHaveLength(3)
  })

  it('shows and hides columns, except fixed ones, and goes back to the default ones', () => {
    const { table, headings } = setup(1)
    expect(headings()).toEqual(['id', 'ms'])
    expect(table.columns.map(({ id }) => id)).toEqual(['ms', 'extra'])

    table.toggleColumn('ms', false)
    table.toggleColumn('extra', true)
    expect(headings()).toEqual(['id', 'extra'])
    expect(table.isDefault).toBe(false)

    table.resetColumns()
    expect(headings()).toEqual(['id', 'ms'])
    expect(table.isDefault).toBe(true)
  })
})
