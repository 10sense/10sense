import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope, ref, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import {
  answerLeave,
  drawerSettled,
  installLeaveGuard,
  isAskingToLeave,
  keepsDrawer,
  leaveUnasked,
  useUnsavedChanges,
} from '../leaveGuard'

const page = { template: '<div />' }

let router: Router
let scope: EffectScope
const path = () => router.currentRoute.value.path
/** Gives the page that is slow to load. */
let load: () => void

/** A form with unsaved edits, on every page but those it `stays` on. */
function dirtyForm(stays: (path: string) => boolean = () => false) {
  const dirty = ref(true)
  scope.run(() => useUnsavedChanges({ dirty, stays: (to) => stays(to.path) }))
  return dirty
}

/** Starts a navigation, up to the question if it asks one. */
async function go(to: string) {
  const done = router.push(to)
  await flushPromises()
  return done
}
/** As `go`, for one that waits for an answer. */
async function ask(to: string) {
  void router.push(to)
  await flushPromises()
}

beforeEach(async () => {
  scope = effectScope()
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'Login', component: page },
      { path: '/old', redirect: '/b' },
      { path: '/slow', component: () => new Promise((resolve) => (load = () => resolve(page))) },
      { path: '/:p(.*)*', component: page },
    ],
  })
  installLeaveGuard(router)
  await router.push('/start')
  await router.push('/a')
})
afterEach(() => {
  answerLeave(false)
  scope.stop()
})

describe('installLeaveGuard', () => {
  it('asks before unsaved edits go, and does as answered', async () => {
    dirtyForm()
    await ask('/b')
    expect(isAskingToLeave.value).toBe(true)
    expect(path()).toBe('/a')

    answerLeave(false)
    await flushPromises()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/a')

    await ask('/b')
    answerLeave(true)
    await flushPromises()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/b')
  })

  it('does not ask without unsaved edits, or once their form is gone', async () => {
    const dirty = dirtyForm()
    dirty.value = false
    await go('/b')
    expect(path()).toBe('/b')
    dirty.value = true
    scope.stop()
    await go('/c')
    expect(path()).toBe('/c')
  })

  it('does not ask when the form stays', async () => {
    dirtyForm((to) => to.startsWith('/a/'))
    await go('/a/create')
    expect(path()).toBe('/a/create')
    await ask('/b')
    expect(isAskingToLeave.value).toBe(true)
  })

  it('asks once for two forms', async () => {
    dirtyForm()
    dirtyForm()
    await ask('/b')
    answerLeave(true)
    await flushPromises()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/b')
  })

  it.each(['/a?x=1', '/a#main', '/login'])('lets %s through', async (to) => {
    dirtyForm()
    await go(to)
    expect(router.currentRoute.value.fullPath).toBe(to)
  })

  it('answers a navigation that another takes the place of, and another takes its place, and asks anew', async () => {
    dirtyForm()
    const first = router.push('/b')
    await flushPromises()
    await ask('/c')
    expect(await first).toBeTruthy()
    expect(isAskingToLeave.value).toBe(true)
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/c')
  })

  it('closes the question when a navigation that does not ask takes its place', async () => {
    dirtyForm()
    const first = router.push('/b')
    await flushPromises()
    await go('/login')
    expect(await first).toBeTruthy()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/login')
  })

  it('closes the question when a navigation to where the user is cancels the one that waits', async () => {
    dirtyForm()
    const first = router.push('/b')
    await flushPromises()
    // Duplicated: it ends without coming by the guard.
    await go('/a')
    expect(await first).toBeTruthy()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/a')
  })

  it('asks on browser back, and stays at the same place in the history', async () => {
    dirtyForm()
    router.back()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(true)
    answerLeave(false)
    await flushPromises()
    expect(path()).toBe('/a')
    expect(router.options.history.location).toBe('/a')
    router.back()
    await flushPromises()
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/start')
  })
})

describe('browser back and forward while it asks', () => {
  const place = () => router.options.history.location

  beforeEach(async () => {
    await router.push('/c')
    dirtyForm()
    router.back()
    await flushPromises()
  })

  it('goes back twice, to where the history is', async () => {
    router.back()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(true)
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/start')
    expect(place()).toBe('/start')
  })

  it('stays, where the history is, when kept after going back twice', async () => {
    router.back()
    await flushPromises()
    answerLeave(false)
    await flushPromises()
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
  })

  it('puts the history back when a navigation to where the user is closes the question', async () => {
    await go('/c')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
  })

  it('closes the question on forward, back where the user is', async () => {
    router.forward()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
    router.back()
    await flushPromises()
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/a')
    expect(place()).toBe('/a')
  })
})

describe('a navigation that started before the one that waits', () => {
  it('leaves the question open when it ends, cancelled, once its page has loaded', async () => {
    dirtyForm()
    const slow = router.push('/slow')
    await flushPromises()
    await ask('/b')
    expect(isAskingToLeave.value).toBe(true)
    load()
    expect(await slow).toBeTruthy()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(true)
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/b')
  })
})

describe('a form that is being saved', () => {
  it('refuses a navigation that would take it away, without asking', async () => {
    const saving = ref(true)
    scope.run(() => useUnsavedChanges({ dirty: true, saving, stays: (to) => to.path === '/b' }))
    await go('/c')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/a')
    await go('/b')
    expect(path()).toBe('/b')
    saving.value = false
    await ask('/c')
    expect(isAskingToLeave.value).toBe(true)
  })

  it('refuses browser back, and stays at the same place in the history', async () => {
    scope.run(() => useUnsavedChanges({ dirty: true, saving: true, stays: () => false }))
    router.back()
    await flushPromises()
    expect(path()).toBe('/a')
    scope.stop()
    router.back()
    await flushPromises()
    expect(path()).toBe('/start')
  })
})

describe('drawerSettled', () => {
  // An action in the drawer succeeds while each navigation is under way.
  beforeEach(() => void router.beforeEach((to) => drawerSettled(to)))

  it('settles a form that says so, whatever it stays on', async () => {
    scope.run(() => useUnsavedChanges({ dirty: true, stays: () => false, settledWithDrawer: true }))
    await go('/b')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/b')
  })

  it('still asks about a form that does not say so, also one that stays as a drawer does', async () => {
    scope.run(() => useUnsavedChanges({ dirty: true, stays: keepsDrawer }))
    await ask('/b')
    expect(isAskingToLeave.value).toBe(true)
    expect(path()).toBe('/a')
  })
})

describe('leaveUnasked', () => {
  it.each(['/b', '/old'])('goes to %s without asking, that once', async (to) => {
    dirtyForm()
    await leaveUnasked(router, to)
    expect(path()).toBe('/b')
    await ask('/a')
    expect(isAskingToLeave.value).toBe(true)
  })

  it('does not let another navigation through that starts meanwhile', async () => {
    dirtyForm()
    void leaveUnasked(router, '/b')
    await ask('/c')
    expect(isAskingToLeave.value).toBe(true)
    expect(path()).toBe('/a')
  })
})
