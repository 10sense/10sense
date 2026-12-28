import { describe, expect, it, vi } from 'vitest'
import { msg } from '@shared/i18n/message'
import { httpError } from '@/tests/apiErrors'
import { dataSlice } from '../data'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('dataSlice', () => {
  it('loads only what it lacks, when asked to ensure it is loaded', async () => {
    const fetch = vi.fn(async () => 'loaded')
    const slice = dataSlice({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await Promise.all([slice.ensureLoaded(), slice.ensureLoaded()])
    await slice.ensureLoaded()
    expect(slice.data).toBe('loaded')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('offers that only where load takes no arguments', () => {
    const slice = dataSlice<string, [id: string]>({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: async (id) => id,
    })
    // @ts-expect-error data loaded for another id is not what was asked for
    void slice.ensureLoaded()
    expect(slice.data).toBeNull()
  })

  it('clears back to before the first load', async () => {
    const slice = dataSlice({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: async () => 'loaded',
    })
    await slice.load()
    expect(slice.data).toBe('loaded')
    slice.clear()
    expect(slice.data).toBeNull()
    expect(slice.error).toBeNull()
    expect(slice.loading).toBe(false)
  })

  it('drops a load still running when cleared', async () => {
    let finish!: (value: string) => void
    const slice = dataSlice({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: () => new Promise<string>((resolve) => (finish = resolve)),
    })
    const loading = slice.load()
    expect(slice.loading).toBe(true)
    slice.clear()
    finish('late')
    await loading
    expect(slice.data).toBeNull()
    expect(slice.loading).toBe(false)
  })

  it('loads quietly once there is data: a poll does not show as loading', async () => {
    let finish!: (value: string) => void
    const slice = dataSlice({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: () => new Promise<string>((resolve) => (finish = resolve)),
    })
    // Nothing to keep showing yet: the first one shows.
    const first = slice.loadQuietly()
    expect(slice.loading).toBe(true)
    finish('first')
    await first
    expect(slice.loading).toBe(false)

    const poll = slice.loadQuietly()
    expect(slice.loading).toBe(false)
    finish('second')
    await poll
    expect(slice.data).toBe('second')
  })

  it('stands back, loading quietly, while another load runs', async () => {
    const answers: ((value: string) => void)[] = []
    const fetch = vi.fn(() => new Promise<string>((resolve) => answers.push(resolve)))
    const slice = dataSlice({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    const loading = slice.load()
    await slice.loadQuietly()
    expect(fetch).toHaveBeenCalledOnce()
    answers[0]!('loaded')
    await loading
    expect(slice.data).toBe('loaded')
    expect(slice.loading).toBe(false)

    // A load takes over from a quiet one, and shows.
    const poll = slice.loadQuietly()
    const reload = slice.load()
    expect(slice.loading).toBe(true)
    answers[1]!('polled')
    answers[2]!('reloaded')
    await Promise.all([poll, reload])
    expect(slice.data).toBe('reloaded')
    expect(slice.loading).toBe(false)
  })

  it('keeps the failure of a quiet load', async () => {
    let fails = false
    const slice = dataSlice({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: async () => {
        if (fails) throw new Error('down')
        return 'loaded'
      },
    })
    await slice.load()
    fails = true
    await slice.loadQuietly()
    expect(slice.error).not.toBeNull()
    expect(slice.data).toBe('loaded')
  })

  it('loads quietly after a first load that failed: the failure stays as it is until an answer', async () => {
    let finish!: (value: string) => void
    let fails = true
    const slice = dataSlice({
      loadFailed: msg('app.interfaces.load_failed'),
      fetch: () =>
        fails ? Promise.reject(new Error('down')) : new Promise<string>((r) => (finish = r)),
    })
    await slice.load()
    fails = false
    const poll = slice.loadQuietly()
    expect(slice.loading).toBe(false)
    expect(slice.error).not.toBeNull()
    finish('back')
    await poll
    expect(slice.error).toBeNull()
    expect(slice.data).toBe('back')
  })

  it('keeps its error until the next answer, or until cleared', async () => {
    const next = deferred<string>()
    const fetch = vi.fn().mockRejectedValueOnce(httpError(403)).mockReturnValueOnce(next.promise)
    const slice = dataSlice<string>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await slice.load()
    const reload = slice.load()
    expect(slice.error).not.toBeNull()
    next.resolve('loaded')
    await reload
    expect(slice).toMatchObject({ error: null })
    fetch.mockRejectedValueOnce(httpError(403))
    await slice.load()
    expect(slice.error).not.toBeNull()
    slice.clear()
    expect(slice).toMatchObject({ error: null })
  })

  it('has the error of a quiet load too', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(httpError(403)).mockResolvedValueOnce('loaded')
    const slice = dataSlice<string>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await slice.loadQuietly()
    expect(slice.error).not.toBeNull()
    await slice.loadQuietly()
    expect(slice.error).toBeNull()
  })

  it('words a failed load as told', async () => {
    const what = msg('app.interfaces.load_failed')
    const slice = dataSlice({
      loadFailed: what,
      fetch: () => Promise.reject(httpError(500, { errorMessage: 'Unexpected error' })),
      describeError: (_, sentence) => [sentence],
    })
    await slice.load()
    expect(slice.error).toEqual([what])
  })
})
