import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import { useAuthTesterStore } from '../tester'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ servers: ['Local Database', 'Directory'] })
})

describe('auth tester store', () => {
  it('chooses the first server', async () => {
    const store = useAuthTesterStore()
    await store.load()
    expect(store.servers.data).toEqual(['Local Database', 'Directory'])
    expect(store.server).toBe('Local Database')
  })

  it('keeps the chosen server while it is listed, else takes the first', async () => {
    const store = useAuthTesterStore()
    await store.load()
    store.server = 'Directory'
    await store.load()
    expect(store.server).toBe('Directory')

    vi.mocked(getJson).mockResolvedValue({ servers: ['Local Database'] })
    await store.load()
    expect(store.server).toBe('Local Database')
  })

  it('leaves the choice alone when the servers do not load', async () => {
    const store = useAuthTesterStore()
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    await store.load()
    expect(rendered(store.servers.error)).toContain('Could not load the authentication servers.')
    expect(store.server).toBe('')

    await store.load()
    store.server = 'Directory'
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    await store.load()
    expect(store.server).toBe('Directory')
  })
})
