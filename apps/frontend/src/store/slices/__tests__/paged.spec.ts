import { describe, expect, it } from 'vitest'
import { msg } from '@shared/i18n/message'
import { pagedSlice, type PageQuery } from '..'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

const page = (n: number): PageQuery => ({ page: n, itemsPerPage: 10, sortBy: [] })

describe('pagedSlice', () => {
  it('loads a page, its total, and the same page again on reload', async () => {
    const asked: number[] = []
    const list = pagedSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: async (query) => {
        asked.push(query.page)
        return { rows: [query.page], total: 30 }
      },
    })
    expect(list.empty).toBeNull()
    await list.load(page(2))
    await list.reload()
    expect(asked).toEqual([2, 2])
    expect(list.rows).toEqual([2])
    expect(list.total).toBe(30)
    expect(list.empty).toBe(false)
  })

  it('clears back to before the first answer, dropping a load that runs', async () => {
    const late = deferred<{ rows: number[]; total: number }>()
    const list = pagedSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: () => late.promise,
    })
    list.rows = [1]
    list.total = 1
    const load = list.load(page(1))
    list.clear()
    expect(list).toMatchObject({ rows: [], total: 0, empty: null, loading: false })
    late.resolve({ rows: [2], total: 1 })
    await load
    expect(list).toMatchObject({ rows: [], total: 0, empty: null })
  })
})
