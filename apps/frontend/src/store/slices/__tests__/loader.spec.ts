import { describe, expect, it, vi } from 'vitest'
import { text, type Message } from '@shared/i18n/message'
import { createLoader } from '../loader'

/** A loader over a plain state, with a `fetch` that the test answers. */
function setup() {
  const state = { loading: false, error: null as Message[] | null, answer: null as string | null }
  const waiting: { resolve(answer: string): void; reject(error: Error): void }[] = []
  const fetch = vi.fn(
    () => new Promise<string>((resolve, reject) => waiting.push({ resolve, reject }))
  )
  const loader = createLoader({
    state: () => state,
    hasAnswer: () => state.answer !== null,
    fetch,
    receive: (answer: string) => void (state.answer = answer),
    describeError: () => [text('failed')],
  })
  const answer = (index: number) => {
    const call = waiting[index]
    if (!call) throw new Error(`No request ${index}`)
    return call
  }
  return { state, fetch, loader, answer }
}

/** Whether `promise` has settled by now. */
async function settled(promise: Promise<void>) {
  let done = false
  void promise.then(() => (done = true))
  await Promise.resolve()
  await Promise.resolve()
  return done
}

describe('createLoader ensureLoaded', () => {
  it('loads when there is no answer yet', async () => {
    const { state, fetch, loader, answer } = setup()
    const ensured = loader.ensureLoaded()
    expect(state.loading).toBe(true)
    answer(0).resolve('first')
    await ensured
    expect(state.answer).toBe('first')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('does nothing once there is an answer', async () => {
    const { state, fetch, loader, answer } = setup()
    const loading = loader.load()
    answer(0).resolve('first')
    await loading
    await loader.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(state.loading).toBe(false)
  })

  it.each(['load', 'loadQuietly', 'ensureLoaded'] as const)(
    'joins a running %s: no second request, and it waits for the answer',
    async (method) => {
      const { state, fetch, loader, answer } = setup()
      const running = loader[method]()
      const ensured = loader.ensureLoaded()
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(await settled(ensured)).toBe(false)
      answer(0).resolve('first')
      await Promise.all([running, ensured])
      expect(state.answer).toBe('first')
    }
  )

  it('does not wait for a reload of an answer it has', async () => {
    const { fetch, loader, answer } = setup()
    const loading = loader.load()
    answer(0).resolve('first')
    await loading
    void loader.load()
    expect(await settled(loader.ensureLoaded())).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('joins the reload of an answer whose last load failed', async () => {
    const { state, fetch, loader, answer } = setup()
    const loading = loader.load()
    answer(0).resolve('first')
    await loading
    const failing = loader.load()
    answer(1).reject(new Error('down'))
    await failing
    void loader.load()
    const ensured = loader.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(await settled(ensured)).toBe(false)
    answer(2).resolve('third')
    await ensured
    expect(state).toMatchObject({ answer: 'third', error: null })
  })

  it('joins the newest of two running loads', async () => {
    const { state, fetch, loader, answer } = setup()
    void loader.load()
    void loader.load()
    const ensured = loader.ensureLoaded()
    answer(0).resolve('old')
    expect(await settled(ensured)).toBe(false)
    answer(1).resolve('new')
    await ensured
    expect(state.answer).toBe('new')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('resolves when the load it joined fails', async () => {
    const { state, loader, answer } = setup()
    void loader.load()
    const ensured = loader.ensureLoaded()
    answer(0).reject(new Error('down'))
    await ensured
    expect(state.error).not.toBeNull()
  })

  it('loads again after a first load that failed', async () => {
    const { state, fetch, loader, answer } = setup()
    const failing = loader.ensureLoaded()
    answer(0).reject(new Error('down'))
    await failing
    const ensured = loader.ensureLoaded()
    answer(1).resolve('second')
    await ensured
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(state).toMatchObject({ answer: 'second', error: null })
  })

  it('loads again after a reload that failed and kept the old answer', async () => {
    const { state, fetch, loader, answer } = setup()
    const loading = loader.load()
    answer(0).resolve('first')
    await loading
    const reloading = loader.load()
    answer(1).reject(new Error('down'))
    await reloading
    expect(state).toMatchObject({ answer: 'first' })
    expect(state.error).not.toBeNull()
    const ensured = loader.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(3)
    answer(2).resolve('third')
    await ensured
    expect(state).toMatchObject({ answer: 'third', error: null })
  })

  it('loads anew after a reset that dropped a running load', async () => {
    const { state, fetch, loader, answer } = setup()
    void loader.load()
    loader.reset()
    const ensured = loader.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(2)
    answer(0).resolve('dropped')
    answer(1).resolve('second')
    await ensured
    expect(state.answer).toBe('second')
  })

  it('drops a running load and keeps the error of the last one', async () => {
    const { state, loader, answer } = setup()
    const failing = loader.load()
    answer(0).reject(new Error('down'))
    await failing
    const dropped = loader.load()
    expect(state.loading).toBe(true)
    loader.drop()
    expect(state.loading).toBe(false)
    answer(1).resolve('late')
    await dropped
    expect(state.answer).toBeNull()
    expect(state.error).not.toBeNull()
    loader.reset()
    expect(state.error).toBeNull()
  })

  it('does not join a load whose fetch threw at once', async () => {
    const state = { loading: false, error: null as Message[] | null }
    const fetch = vi.fn((): Promise<string> => {
      throw new Error('down')
    })
    const loader = createLoader({
      state: () => state,
      hasAnswer: () => false,
      fetch,
      receive: () => undefined,
      describeError: () => [text('failed')],
    })
    await loader.load()
    await loader.ensureLoaded()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
