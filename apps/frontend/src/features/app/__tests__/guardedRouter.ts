import { effectScope, ref, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { answerLeave, useUnsavedChanges } from '../leaveGuard'

const page = { template: '<div />' }

export let router: Router
export let scope: EffectScope
export const path = () => router.currentRoute.value.path
/** Gives the page that is slow to load. */
export let load: () => void

/** A form with unsaved edits, on every page but those it `stays` on. */
export function dirtyForm(stays: (path: string) => boolean = () => false) {
  const dirty = ref(true)
  scope.run(() => useUnsavedChanges({ dirty, stays: (to) => stays(to.path) }))
  return dirty
}

/** Starts a navigation, up to the question if it asks one. */
export async function go(to: string) {
  const done = router.push(to)
  await flushPromises()
  return done
}
/** As `go`, for one that waits for an answer. */
export async function ask(to: string) {
  void router.push(to)
  await flushPromises()
}

/** A router with these modules on it, at `/a` after `/start`. */
export async function setUp(...installs: ((router: Router) => void)[]) {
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
  for (const install of installs) install(router)
  await router.push('/start')
  await router.push('/a')
}

export function tearDown() {
  answerLeave(false)
  scope.stop()
}
