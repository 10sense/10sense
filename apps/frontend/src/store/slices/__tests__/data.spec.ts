import { describe, expect, it } from 'vitest'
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
})
