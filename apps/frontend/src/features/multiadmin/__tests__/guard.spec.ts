import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { buildRoutes } from '@/router'
import { bus } from '@/lib/bus'
import { listInstances } from '@/lib/multiadminApi'
import { useInstanceStore } from '@/store/instanceStore'
import { installLeaveGuard, isAskingToLeave, useUnsavedChanges } from '@/features/app/leaveGuard'
import { installInstanceGuard } from '../guard'

vi.mock('@/lib/multiadminApi', () => ({ listInstances: vi.fn() }))

function guarded() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  installInstanceGuard(router)
  return router
}

beforeEach(() => {
  bus.all.clear()
  setActivePinia(createPinia())
  vi.mocked(listInstances).mockResolvedValue([
    { id: 'a', name: 'fw01', url: 'https://fw01', enabled: true },
  ])
})

describe('routes', () => {
  const paths = (multi: boolean, plugin = false) =>
    buildRoutes(multi, plugin).flatMap((r) => [r.path, ...(r.children ?? []).map((c) => c.path)])

  it('single: no /multiadmin route', () => {
    expect(paths(false, true)).toContain('/login')
    expect(paths(false).filter((p) => p.startsWith('multiadmin'))).toEqual([])
  })

  it('with an API key: no /login route', () => {
    expect(paths(false)).not.toContain('/login')
    expect(paths(false, true)).toContain('/login')
  })

  it('multi: no /login route', () => {
    expect(paths(true)).not.toContain('/login')
    expect(paths(true)).toEqual(
      expect.arrayContaining(['multiadmin', 'multiadmin/create', 'multiadmin/edit/:id'])
    )
  })
})

describe('guard', () => {
  it('/dashboard goes to /multiadmin with nothing selected', async () => {
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })

  it.each(['/multiadmin/create', '/multiadmin/edit/a'])('leaves %s alone', async (path) => {
    const router = guarded()
    await router.push(path)
    expect(router.currentRoute.value.path).toBe(path)
  })

  it('stays when one is selected', async () => {
    sessionStorage.setItem('10sense.instance', 'a')
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.path).toBe('/dashboard')
  })

  it('redirects when the selected instance no longer exists', async () => {
    sessionStorage.setItem('10sense.instance', 'gone')
    const router = guarded()
    await router.push('/dashboard')
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })

  it('returns to /multiadmin when a reload finds the selection gone', async () => {
    sessionStorage.setItem('10sense.instance', 'a')
    const router = guarded()
    await router.push('/dashboard')
    // Removed in another tab; this one reloads the list, e.g. by opening the menu.
    vi.mocked(listInstances).mockResolvedValue([])
    await useInstanceStore().list.load()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })

  it('opens an add form directly even with a stale selection', async () => {
    sessionStorage.setItem('10sense.instance', 'gone')
    const router = guarded()
    await router.push('/multiadmin/create')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/multiadmin/create')
  })

  it('instance:lost navigates to /multiadmin', async () => {
    sessionStorage.setItem('10sense.instance', 'a')
    const router = guarded()
    await router.push('/dashboard')
    bus.emit('instance:lost')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })

  it('instance:lost does not ask about unsaved changes', async () => {
    sessionStorage.setItem('10sense.instance', 'a')
    const router = guarded()
    installLeaveGuard(router)
    await router.push('/dashboard')
    const scope = effectScope()
    scope.run(() => useUnsavedChanges({ dirty: true, stays: () => false }))
    bus.emit('instance:lost')
    await flushPromises()
    scope.stop()
    expect(isAskingToLeave.value).toBe(false)
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })
})
