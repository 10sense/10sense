import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { fetchSession, submitLogin } from '@/lib/opnsenseSession'
import { useLocalStore } from '@/store/localStore'
import { useAuthStore } from '../authStore'

vi.mock('@/lib/opnsenseSession', () => ({
  fetchSession: vi.fn(),
  submitLogin: vi.fn(),
  endSession: vi.fn(),
}))

const signedOut = { kind: 'signedOut', csrf: { name: 'k', value: 'v' } } as const
const signedIn = { kind: 'signedIn', passwordChangeRequired: false } as const

describe('authStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.mocked(fetchSession).mockReset().mockResolvedValue(signedOut)
    vi.mocked(submitLogin).mockReset()
  })

  it('reports wrong credentials when the form comes back', async () => {
    vi.mocked(submitLogin).mockResolvedValue(signedOut)
    const store = useAuthStore()

    await store.login('admin', 'wrong', true)

    expect(store.status).toBe('signedOut')
    expect(store.error).toBe('invalidCredentials')
    expect(useLocalStore().username).toBe('')
  })

  it('remembers the username only when asked', async () => {
    vi.mocked(submitLogin).mockResolvedValue(signedIn)
    const store = useAuthStore()

    await store.login('admin', 'secret', true)
    expect(store.status).toBe('signedIn')
    expect(useLocalStore().username).toBe('admin')

    await store.login('admin', 'secret', false)
    expect(useLocalStore().username).toBe('')
  })

  it('reports a network failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchSession).mockRejectedValue(new TypeError('offline'))
    const store = useAuthStore()

    await store.check()

    expect(store.error).toBe('unavailable')
    expect(store.busy).toBe(false)
  })
})
