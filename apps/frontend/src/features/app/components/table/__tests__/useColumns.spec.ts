import { describe, expect, it } from 'vitest'
import { useColumns, type DataColumn } from '../useColumns'

type Row = { name: string; ip: string; tag: string }
const columns: DataColumn<Row>[] = [
  { key: 'name', title: 'Name', rowHeader: true },
  { key: 'ip', title: 'IP' },
  { key: 'tag', title: 'Tag', hidden: true },
]

describe('useColumns', () => {
  it('shows all but the hidden columns, and offers all but the row header', () => {
    const table = useColumns(columns)
    expect(table.headers.map((h) => h.key)).toEqual(['name', 'ip'])
    expect(table.columns).toEqual([
      { id: 'ip', label: 'IP', shown: true },
      { id: 'tag', label: 'Tag', shown: false },
    ])
    expect(table.isDefault).toBe(true)
  })

  it('shows and hides chosen columns, and goes back to the default ones', () => {
    const table = useColumns(columns)
    table.toggleColumn('tag', true)
    table.toggleColumn('ip', false)
    expect(table.headers.map((h) => h.key)).toEqual(['name', 'tag'])
    expect(table.isDefault).toBe(false)
    table.resetColumns()
    expect(table.headers.map((h) => h.key)).toEqual(['name', 'ip'])
    expect(table.isDefault).toBe(true)
  })
})
