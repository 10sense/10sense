import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { postJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import { usePackageDetailsStore } from '../updates/packageDetails'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ details: 'Command line tool' })
})

describe('package details store', () => {
  it('reads the details of a package once, and keeps them', async () => {
    const store = usePackageDetailsStore()
    await store.load('curl')
    await store.load('curl')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/details/{package}',
      {},
      { package: 'curl' }
    )
    expect(store.get('curl')).toEqual({
      loading: false,
      text: 'Command line tool',
      error: null,
      hasNone: false,
    })
  })

  it('does not ask twice while a read is under way', async () => {
    const store = usePackageDetailsStore()
    const first = store.load('curl')
    expect(store.get('curl')?.loading).toBe(true)
    await store.load('curl')
    await first
    expect(postJson).toHaveBeenCalledTimes(1)
  })

  it('says when the firewall has no details, which it answers as a list', async () => {
    vi.mocked(postJson).mockResolvedValue([])
    const store = usePackageDetailsStore()
    await store.load('curl')
    expect(store.get('curl')?.hasNone).toBe(true)
  })

  it('keeps a failure, and reads again on the next try', async () => {
    vi.mocked(postJson).mockRejectedValueOnce(new Error('offline'))
    const store = usePackageDetailsStore()
    await store.load('curl')
    expect(rendered(store.get('curl')?.error)).toContain('Could not load the package details.')
    await store.load('curl')
    expect(store.get('curl')?.text).toBe('Command line tool')
  })

  it('asks nothing for a name the firewall cannot address', async () => {
    const store = usePackageDetailsStore()
    await store.load('libc++')
    expect(postJson).not.toHaveBeenCalled()
    expect(store.get('libc++')).toBeUndefined()
  })
})
