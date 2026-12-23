import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { bus } from '@/lib/bus'
import { getJson } from '@/lib/api'
import { useAuthStore } from '@/features/app/stores/authStore'
import { useSessionStore } from '@/store/sessionStore'
import { reloadTo } from '@/lib/reload'
import { installSessionGuard } from '../guard'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

const page = { template: '<div />' }

function guarded() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'Login', component: page },
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: page,
        meta: { access: ['/api/dashboard'] },
      },
      { path: '/', redirect: '/dashboard' },
      {
        path: '/section',
        redirect: '/section/a',
        children: [
          { path: '/section/a', component: page, meta: { access: ['/api/a'] } },
          { path: '/section/b', component: page, meta: { access: ['/api/b'] } },
        ],
      },
      {
        path: '/list',
        children: [
          { path: '', component: page, meta: { access: ['/api/a'] } },
          { path: 'logs', component: page, meta: { access: ['/api/b'] } },
        ],
      },
      { path: '/:p(.*)*', component: page },
    ],
  })
  installSessionGuard(router)
  return router
}

const signedIn = (passwordChangeRequired = false, access?: string[]) =>
  vi.mocked(getJson).mockResolvedValue({
    username: 'root',
    csrf: 't',
    password_change_required: passwordChangeRequired ? '1' : '0',
    access,
  })
const signedOut = () =>
  vi.mocked(getJson).mockRejectedValue({ isAxiosError: true, response: { status: 401 } })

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

  it('sends a signed-out user to the login page, asking the firewall once', async () => {
    signedOut()
    const router = guarded()
    await router.push('/routing/static?x=1')
    expect(router.currentRoute.value.fullPath).toBe('/login')
    expect(getJson).toHaveBeenCalledOnce()
  })

  it('sends a signed-in user from the login page to the dashboard', async () => {
    signedIn()
    const router = guarded()
    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('Dashboard')
  })

  it('keeps a required password change on the login page', async () => {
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

  it('leads a section to the first page of it that the user can open', async () => {
    signedIn(false, ['api/b'])
    const router = guarded()
    await router.push('/section')
    expect(router.currentRoute.value.path).toBe('/section/b')
  })

  it('leads a page with others under it to the first the user can open', async () => {
    signedIn(false, ['api/b'])
    const router = guarded()
    await router.push('/list')
    expect(router.currentRoute.value.path).toBe('/list/logs')
  })

  it('stays on a page without access, for the shell to say so', async () => {
    signedIn(false, ['api/b'])
    const router = guarded()
    await router.push('/section/a')
    expect(router.currentRoute.value.path).toBe('/section/a')
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/dashboard')
    await router.push('/login')
    expect(router.currentRoute.value.path).toBe('/dashboard')
  })

  it('stays on the first page of a section without any the user can open', async () => {
    signedIn(false, [])
    const router = guarded()
    await router.push('/section')
    expect(router.currentRoute.value.path).toBe('/section/a')
  })

  it('loads the login page anew when the session is lost on a page', async () => {
    signedIn()
    const router = guarded()
    await router.push('/dashboard')
    signedOut()
    bus.emit('session:lost')
    await flushPromises()
    expect(reloadTo).toHaveBeenCalledWith('/login?expired')
  })

  it('goes to the dashboard after a login', async () => {
    signedOut()
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.name).toBe('Login')

    signedIn()
    await useSessionStore().refresh()
    useAuthStore().leaving = true
    bus.emit('session:started')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('Dashboard')
    // Or the user menu's Logout would do nothing.
    expect(useAuthStore().leaving).toBe(false)
  })

  it('says that the session expired when it is lost on the login page', async () => {
    signedOut()
    const router = guarded()
    await router.push('/login')
    bus.emit('session:lost')
    expect(useAuthStore().error).toBe('expired')
  })
})
