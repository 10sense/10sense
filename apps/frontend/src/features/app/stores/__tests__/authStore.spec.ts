import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { endSession, openLogin, submitLogin } from '@/lib/opnsenseSession'
import { reloadTo } from '@/lib/reload'
import { useLocalStore } from '@/store/localStore'
import { useSessionStore } from '@/store/sessionStore'
import { useAuthStore } from '../authStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))
vi.mock('@/lib/opnsenseSession', () => ({
  openLogin: vi.fn(),
  submitLogin: vi.fn(),
  endSession: vi.fn(),
}))

const form = { kind: 'form', csrf: { name: 'k', value: 'v' } } as const
const session = { username: 'admin', csrf: 't', password_change_required: '0' }

describe('authStore', () => {
  const started = vi.fn()
  bus.on('session:started', started)

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    vi.mocked(openLogin).mockResolvedValue(form)
    vi.mocked(submitLogin).mockResolvedValue({ kind: 'passed' })
    vi.mocked(getJson).mockResolvedValue(session)
  })

  it('reports wrong credentials when the form comes back', async () => {
    vi.mocked(submitLogin).mockResolvedValue(form)
    const store = useAuthStore()

    await store.login('admin', 'wrong', true)

    expect(store.error).toBe('invalidCredentials')
    expect(useLocalStore().username).toBe('')
    expect(started).not.toHaveBeenCalled()
  })

  it('remembers the username only when asked', async () => {
    await useAuthStore().login('admin', 'secret', true)
    expect(useLocalStore().username).toBe('admin')

    setActivePinia(createPinia())
    await useAuthStore().login('admin', 'secret', false)
    expect(useLocalStore().username).toBe('')
  })

  it('goes on without posting when a session is already there', async () => {
    vi.mocked(openLogin).mockResolvedValue({ kind: 'passed' })
    const store = useAuthStore()

    await store.login('admin', 'secret', true)

    expect(submitLogin).not.toHaveBeenCalled()
    expect(started).toHaveBeenCalledOnce()
    // Somebody else may be signed in.
    expect(useLocalStore().username).toBe('')
  })

  it('passes on why the firewall refused', async () => {
    vi.mocked(openLogin).mockResolvedValue({ kind: 'rejected', detail: 'DNS Rebind attack' })
    const store = useAuthStore()

    await store.login('admin', 'secret', false)

    expect(store.error).toBe('rejected')
    expect(store.errorDetail).toBe('DNS Rebind attack')
  })

  it('reports a request that fails or times out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(openLogin).mockRejectedValue(new DOMException('slow', 'TimeoutError'))
    const store = useAuthStore()

    await store.login('admin', 'secret', false)

    expect(store.error).toBe('unavailable')
    expect(store.busy).toBe(false)
  })

  it('loads the login page as a new page after logging out', async () => {
    await useAuthStore().logout()
    expect(reloadTo).toHaveBeenCalledWith('/login')
  })

  it('logs out on the login page without a new page', async () => {
    await useAuthStore().logout({ stay: true })
    expect(endSession).toHaveBeenCalledOnce()
    expect(useSessionStore().status).toBe('signedOut')
    expect(reloadTo).not.toHaveBeenCalled()
  })

  it('stays, and says so, when logging out fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(endSession).mockRejectedValue(new TypeError('offline'))
    const notify = vi.fn()
    bus.on('notify', notify)

    await useAuthStore().logout()

    expect(reloadTo).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    bus.off('notify', notify)
  })
})
