import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { keepsDrawer } from '../formStays'
import {
  answerLeave,
  drawerSettled,
  installLeaveGuard,
  isAskingToLeave,
  leaveUnasked,
  useUnsavedChanges,
} from '../leaveGuard'
import { ask, dirtyForm, go, load, path, router, scope, setUp, tearDown } from './guardedRouter'

beforeEach(() => setUp(installLeaveGuard))
afterEach(tearDown)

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
