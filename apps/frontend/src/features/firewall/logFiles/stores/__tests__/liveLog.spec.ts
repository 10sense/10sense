import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { entry } from '../../__tests__/fixtures'
import { useLiveLogStore } from '../liveLog'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const ids = () => useLiveLogStore().entries.map(({ id }) => id)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
})

describe('useLiveLogStore', () => {
  it('loads the newest entries, as many as it keeps', async () => {
    vi.mocked(getJson).mockResolvedValue([entry('c'), entry('b'), entry('a')])
    const store = useLiveLogStore()
    await store.load()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/log', undefined, { limit: '1000' })
    expect(ids()).toEqual(['c', 'b', 'a'])
    expect(store.loaded).toBe(true)
  })

  it('adds what came since the newest entry, before it, and keeps no more than it may', async () => {
    const store = useLiveLogStore()
    vi.mocked(getJson).mockResolvedValue([entry('b'), entry('a')])
    await store.load()

    // Read back to the newest, which comes last.
    vi.mocked(getJson).mockResolvedValue([entry('d'), entry('c'), entry('b')])
    await store.poll()
    expect(getJson).toHaveBeenLastCalledWith('/diagnostics/firewall/log', undefined, {
      digest: 'b',
    })
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])

    // Nothing new: only the newest again.
    vi.mocked(getJson).mockResolvedValue([entry('d')])
    await store.poll()
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])

    // The newest is gone (the log turned over): all of it is new.
    vi.mocked(getJson).mockResolvedValue([entry('f'), entry('e')])
    await store.poll()
    expect(ids()).toEqual(['f', 'e', 'd', 'c', 'b', 'a'])
  })

  it('keeps the history size, read anew when it changes', async () => {
    const store = useLiveLogStore()
    vi.mocked(getJson).mockResolvedValue([entry('a')])
    await store.setHistorySize(5000)
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/log', undefined, { limit: '5000' })

    const many = Array.from({ length: 5001 }, (_, i) => entry(`n${i}`))
    vi.mocked(getJson).mockResolvedValue([...many, entry('a')])
    await store.poll()
    expect(store.entries).toHaveLength(5000)
    expect(store.entries[0]?.id).toBe('n0')
  })

  it('drops a poll that a load overtook', async () => {
    const store = useLiveLogStore()
    vi.mocked(getJson).mockResolvedValue([entry('a')])
    await store.load()

    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const polled = store.poll()
    vi.mocked(getJson).mockResolvedValueOnce([entry('z')])
    await store.load()
    answer([entry('b'), entry('a')])
    await polled
    expect(ids()).toEqual(['z'])
  })

  it('does not poll while a load runs, which brings those entries already', async () => {
    const store = useLiveLogStore()
    vi.mocked(getJson).mockResolvedValue([entry('a')])
    await store.load()

    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const loading = store.load()
    await store.poll()
    expect(getJson).toHaveBeenCalledTimes(2)
    answer([entry('b'), entry('a')])
    await loading
    expect(ids()).toEqual(['b', 'a'])
  })

  it('does not start another load while the first runs, which would drop it', async () => {
    const store = useLiveLogStore()
    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const loading = store.load()
    await store.poll()
    expect(getJson).toHaveBeenCalledOnce()
    answer([entry('a')])
    await loading
    expect(ids()).toEqual(['a'])
  })

  it('reports a failed read, and keeps what it had', async () => {
    const store = useLiveLogStore()
    vi.mocked(getJson).mockResolvedValue([entry('a')])
    await store.load()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await store.poll()
    expect(store.error?.[0]).toEqual({ key: 'firewall.log_files.live.errors.load' })
    expect(ids()).toEqual(['a'])
  })
})
