import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { bus } from '@/lib/bus'
import { getJson } from '@/lib/api'
import { installSessionGuard } from '../guard'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const page = { template: '<div />' }

function guarded() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'Login', component: page },
      { path: '/:p(.*)*', component: page },
    ],
  })
  installSessionGuard(router)
  return router
}

const signedIn = (passwordChangeRequired = false) =>
  vi.mocked(getJson).mockResolvedValue({
    username: 'root',
    csrf: 't',
    password_change_required: passwordChangeRequired ? '1' : '0',
  })

beforeEach(() => {
  bus.all.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
})

describe('installSessionGuard', () => {
  it('lets a signed-in user through, asking the firewall once', async () => {
    signedIn()
    const router = guarded()
    await router.push('/dashboard')
    await router.push('/settings')
    expect(router.currentRoute.value.path).toBe('/settings')
    expect(getJson).toHaveBeenCalledOnce()
  })

  it('sends a signed-out user to the login page, returning afterwards', async () => {
    vi.mocked(getJson).mockRejectedValue({ isAxiosError: true, response: { status: 401 } })
    const router = guarded()
    await router.push('/routing/static?x=1')
    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/routing/static?x=1')
  })

  it('sends a required password change to the login page', async () => {
    signedIn(true)
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.name).toBe('Login')
  })

  it('lets the page report a firewall that does not answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(getJson).mockRejectedValue(new Error('network'))
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.path).toBe('/dashboard')
  })

  it('goes to the login page when the session is lost on a page', async () => {
    signedIn()
    const router = guarded()
    await router.push('/dashboard')
    bus.emit('session:lost')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard')
  })
})
