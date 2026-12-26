import { describe, expect, it, vi } from 'vitest'
import { msg } from '@shared/i18n/message'
import { dataSlice } from '../data'

describe('dataSlice', () => {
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
})
