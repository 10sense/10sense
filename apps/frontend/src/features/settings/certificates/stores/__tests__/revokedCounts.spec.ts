import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { revokedCounts } from '../revokedCounts'

/** A fetch whose calls the spec answers one by one. */
function control() {
  const calls: { id: string; resolve(count: number): void; reject(): void }[] = []
  const fetch = vi.fn(
    (id: string) =>
      new Promise<number>((resolve, reject) => {
        calls.push({ id, resolve, reject: () => reject(new Error('down')) })
      })
  )
  return { fetch, calls }
}

const countsOf = (options: Pick<Parameters<typeof revokedCounts>[0], 'fetch' | 'limit'>) =>
  revokedCounts({ ...options, loadFailed: msg('settings.certificates.revocation.errors.count') })

const ids = ['a', 'b', 'c', 'd', 'e']

describe('revoked counts', () => {
  it('shows every row as loading, then the count when its request returns', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 5 })
    counts.request(['a', 'b'])
    expect(counts.byId).toEqual({ a: { state: 'loading' }, b: { state: 'loading' } })
    calls[1]!.resolve(3)
    await flushPromises()
    expect(counts.byId).toEqual({ a: { state: 'loading' }, b: { state: 'done', count: 3 } })
  })

  it('runs no more than the limit at a time and starts the next as one ends', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 2 })
    counts.request(ids)
    expect(fetch.mock.calls.map(([id]) => id)).toEqual(['a', 'b'])
    calls[0]!.resolve(1)
    await flushPromises()
    expect(fetch.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'c'])
    calls[1]!.reject()
    await flushPromises()
    expect(fetch.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('does not ask again for a row that is counted or being counted', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 5 })
    counts.request(['a', 'b'])
    calls[0]!.resolve(1)
    await flushPromises()
    counts.request(['a', 'b', 'c'])
    expect(fetch.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'c'])
  })

  it('fails one row alone, and asks for it again with the next request', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 5 })
    counts.request(['a', 'b'])
    calls[0]!.reject()
    calls[1]!.resolve(2)
    await flushPromises()
    expect(counts.byId).toEqual({
      a: { state: 'failed', error: counts.error },
      b: { state: 'done', count: 2 },
    })
    expect(counts.error).not.toBeNull()
    expect(counts.denied).toBe(false)
    counts.request(['a', 'b'])
    expect(counts.byId.a).toEqual({ state: 'loading' })
    expect(counts.error).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('counts a refreshed row again before the others that wait, and keeps the newest answer', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 1 })
    counts.request(['a', 'b', 'c'])
    calls[0]!.resolve(1)
    await flushPromises()
    counts.refresh('a')
    expect(counts.byId.a).toEqual({ state: 'loading' })
    calls[1]!.resolve(2)
    await flushPromises()
    // The refresh went before c.
    expect(fetch.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'a'])
    calls[2]!.resolve(7)
    await flushPromises()
    expect(counts.byId.a).toEqual({ state: 'done', count: 7 })
  })

  it('drops the answer to a request that a refresh has replaced', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 2 })
    counts.request(['a'])
    counts.refresh('a')
    calls[0]!.resolve(1)
    await flushPromises()
    expect(counts.byId.a).toEqual({ state: 'loading' })
    calls[1]!.resolve(2)
    await flushPromises()
    expect(counts.byId.a).toEqual({ state: 'done', count: 2 })
  })

  it('forgets a row, so that a later request counts it afresh', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 5 })
    counts.request(['a'])
    calls[0]!.resolve(1)
    await flushPromises()
    counts.forget('a')
    expect(counts.byId).toEqual({})
    counts.request(['a'])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('drops the requests that have not started when it is cancelled, and no others', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 1 })
    counts.request(['a', 'b'])
    counts.cancel()
    expect(counts.byId).toEqual({ a: { state: 'loading' } })
    calls[0]!.resolve(4)
    await flushPromises()
    expect(counts.byId).toEqual({ a: { state: 'done', count: 4 } })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('forgets the failures when it is cancelled: the next visit does not report them again', async () => {
    const { fetch, calls } = control()
    const counts = countsOf({ fetch, limit: 1 })
    counts.request(['a'])
    calls[0]!.reject()
    await flushPromises()
    counts.cancel()
    expect(counts.byId).toEqual({})
    expect(counts.error).toBeNull()
  })
})
