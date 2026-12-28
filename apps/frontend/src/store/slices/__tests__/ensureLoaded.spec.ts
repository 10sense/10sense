import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { httpError } from '@/tests/apiErrors'
import { dataSlice, listSlice, type DataSlice, type ListSlice } from '..'

/** The slices that have it, each loading a number. */
const kinds: [
  string,
  (fetch: () => Promise<number>) => ListSlice<number> | DataSlice<number, []>,
][] = [
  [
    'listSlice',
    (fetch) =>
      listSlice<number>({
        loadFailed: msg('app.interfaces.load_failed'),
        fetch: async () => [await fetch()],
      }),
  ],
  [
    'dataSlice',
    (fetch) => dataSlice<number>({ loadFailed: msg('app.interfaces.load_failed'), fetch }),
  ],
]

describe.each(kinds)('ensureLoaded of %s', (_, make) => {
  /** A slice whose requests are answered by hand, in any order. */
  function setup() {
    const requests: { answer: (value: number) => void; fail: () => void }[] = []
    const fetch = vi.fn(
      () =>
        new Promise<number>((resolve, reject) =>
          requests.push({ answer: resolve, fail: () => reject(httpError(500)) })
        )
    )
    const slice = make(fetch)
    return {
      slice,
      fetch,
      requests,
      /** What the slice has loaded last. */
      value: () => ('rows' in slice ? (slice.rows[0] ?? null) : slice.data),
      async loaded() {
        const load = slice.load()
        requests.at(-1)!.answer(1)
        await load
        fetch.mockClear()
      },
      async failed() {
        const load = slice.load()
        requests.at(-1)!.fail()
        await load
        fetch.mockClear()
      },
      /** Calls it, and tells whether its promise has resolved. */
      ensure() {
        const call = { done: false }
        void slice.ensureLoaded().then(() => (call.done = true))
        return call
      },
    }
  }

  it('loads before the first answer, and ends with it', async () => {
    const { slice, fetch, requests, value, ensure } = setup()
    const call = ensure()
    expect(slice.loading).toBe(true)
    await flushPromises()
    expect(call.done).toBe(false)
    requests[0]!.answer(1)
    await flushPromises()
    expect(call.done).toBe(true)
    expect(value()).toBe(1)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('does nothing once there is an answer, also while a reload runs', async () => {
    const { slice, fetch, loaded, ensure } = setup()
    await loaded()
    await slice.ensureLoaded()
    expect(fetch).not.toHaveBeenCalled()
    void slice.load()
    const call = ensure()
    await flushPromises()
    expect(call.done).toBe(true)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('waits for a load that runs', async () => {
    const { slice, fetch, requests, value, ensure } = setup()
    void slice.load()
    const calls = [ensure(), ensure()]
    await flushPromises()
    expect(calls).toEqual([{ done: false }, { done: false }])
    requests[0]!.answer(1)
    await flushPromises()
    expect(calls).toEqual([{ done: true }, { done: true }])
    expect(value()).toBe(1)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('waits for a quiet load that runs after a failure, which does not show as loading', async () => {
    const { slice, fetch, requests, failed, ensure } = setup()
    await failed()
    void slice.loadQuietly()
    expect(slice.loading).toBe(false)
    const call = ensure()
    await flushPromises()
    expect(call.done).toBe(false)
    requests.at(-1)!.answer(2)
    await flushPromises()
    expect(call.done).toBe(true)
    expect(slice.error).toBeNull()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('ends with a load that fails, without rejecting, and asks again the next time', async () => {
    const { slice, fetch, requests, value } = setup()
    const first = slice.ensureLoaded()
    requests[0]!.fail()
    await expect(first).resolves.toBeUndefined()
    expect(slice.error).not.toBeNull()
    const second = slice.ensureLoaded()
    requests[1]!.answer(1)
    await second
    expect(slice.error).toBeNull()
    expect(value()).toBe(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('asks again after a failed reload', async () => {
    const { slice, fetch, requests, value, loaded, failed } = setup()
    await loaded()
    await failed()
    expect(value()).toBe(1)
    const call = slice.ensureLoaded()
    expect(fetch).toHaveBeenCalledOnce()
    requests.at(-1)!.answer(2)
    await call
    expect(slice.error).toBeNull()
    expect(value()).toBe(2)
  })

  it('waits for the load that replaces the one it joined', async () => {
    const { slice, fetch, requests, value, ensure } = setup()
    void slice.load()
    const call = ensure()
    void slice.load()
    requests[0]!.answer(1)
    await flushPromises()
    expect(call.done).toBe(false)
    expect(value()).toBeNull()
    requests[1]!.answer(2)
    await flushPromises()
    expect(call.done).toBe(true)
    expect(value()).toBe(2)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('ends without an answer, and does not load again, when cleared meanwhile', async () => {
    const { slice, fetch, requests, value, ensure } = setup()
    const call = ensure()
    slice.clear()
    requests[0]!.answer(1)
    await flushPromises()
    expect(call.done).toBe(true)
    expect(value()).toBeNull()
    expect(fetch).toHaveBeenCalledOnce()
  })
})

describe('a dataSlice whose load takes arguments', () => {
  it('has no ensureLoaded: an answer for others is not the one asked for', () => {
    const slice = dataSlice<string, [id: string]>({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: async (id) => id,
    })
    expect('ensureLoaded' in slice).toBe(false)
    // @ts-expect-error It does not compile either.
    expect(() => slice.ensureLoaded()).toThrow(TypeError)
  })
})
