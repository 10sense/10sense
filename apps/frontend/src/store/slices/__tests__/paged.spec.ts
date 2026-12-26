import { describe, expect, it, vi } from 'vitest'
import { msg } from '@shared/i18n/message'
import { httpError, otherFailures } from '@/tests/apiErrors'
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

  it('lets only the newest load write state', async () => {
    const answers = [
      deferred<{ rows: number[]; total: number }>(),
      deferred<{ rows: number[]; total: number }>(),
    ]
    const list = pagedSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: ({ page }) => answers[page - 1]!.promise,
    })
    const loads = [list.load(page(1)), list.load(page(2))]
    answers[0]!.resolve({ rows: [1], total: 1 })
    await loads[0]
    expect(list).toMatchObject({ rows: [], empty: null, loading: true })
    answers[1]!.resolve({ rows: [2], total: 11 })
    await loads[1]
    expect(list).toMatchObject({ rows: [2], total: 11, loading: false })
  })

  it('does not know whether it is empty after a first load that failed', async () => {
    let fail = true
    const list = pagedSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: async () => {
        if (fail) throw new Error('down')
        return { rows: [1], total: 1 }
      },
    })
    expect(list.attempted).toBe(false)
    await list.load(page(1))
    expect(list).toMatchObject({ empty: null, loaded: false, attempted: true })
    expect(list.error).not.toBeNull()
    fail = false
    await list.reload()
    expect(list).toMatchObject({ empty: false, loaded: true, attempted: true, error: null })
    // A reload that fails keeps what the firewall last said.
    fail = true
    await list.reload()
    expect(list).toMatchObject({ empty: false, loaded: true })
    expect(list.error).not.toBeNull()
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

  it.each(otherFailures)('is refused after a 403, and no longer after %s', async (_, other) => {
    const fetch = vi.fn().mockRejectedValue(httpError(403))
    const slice = pagedSlice<number>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    expect(slice.denied).toBe(false)
    await slice.load(page(1))
    expect(slice.denied).toBe(true)
    expect(slice.error).not.toBeNull()
    fetch.mockRejectedValue(other())
    await slice.load(page(1))
    expect(slice.denied).toBe(false)
    expect(slice.error).not.toBeNull()
  })

  it('is refused until the next answer, or until cleared', async () => {
    const next = deferred<{ rows: number[]; total: number }>()
    const fetch = vi.fn().mockRejectedValueOnce(httpError(403)).mockReturnValueOnce(next.promise)
    const slice = pagedSlice<number>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await slice.load(page(1))
    const reload = slice.load(page(1))
    expect(slice.denied).toBe(true)
    next.resolve({ rows: [1], total: 1 })
    await reload
    expect(slice).toMatchObject({ denied: false, error: null })
    fetch.mockRejectedValueOnce(httpError(403))
    await slice.load(page(1))
    expect(slice.denied).toBe(true)
    slice.clear()
    expect(slice).toMatchObject({ denied: false, error: null })
  })
})
