import { afterEach, beforeEach, expect, it } from 'vitest'
import { defineComponent, effectScope } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { keepsDrawer, keepsTab } from '../../formStays'
import {
  answerLeave,
  installLeaveGuard,
  isAskingToLeave,
  useUnsavedChanges,
} from '../../leaveGuard'
import { useCloseAfter } from '../useCloseAfter'

enableAutoUnmount(afterEach)

let router: Router
let closeAfter: ReturnType<typeof useCloseAfter>
const path = () => router.currentRoute.value.path
/** Gives the page that is slow to load. */
let load: () => void
/** Fails the page that does not load. */
let fail: () => void

const page = { template: '<div />' }

/** A drawer with unsaved edits. */
const Drawer = defineComponent({
  setup() {
    useUnsavedChanges({ dirty: true, stays: keepsDrawer, settledWithDrawer: true })
    closeAfter = useCloseAfter('/list')
    return () => null
  },
})

/** Runs an action whose answer the test gives. */
function run() {
  let succeed!: () => void
  void closeAfter(() => new Promise((resolve) => (succeed = () => resolve(true))))
  return async () => {
    succeed()
    await flushPromises()
  }
}
async function go(to: string) {
  void router.push(to)
  await flushPromises()
}

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list/edit/:id', components: { detail: Drawer } },
      {
        path: '/broken',
        component: () => new Promise((_, reject) => (fail = () => reject(new Error('chunk')))),
      },
      { path: '/slow', component: () => new Promise((resolve) => (load = () => resolve(page))) },
      { path: '/:p(.*)*', component: page },
    ],
  })
  installLeaveGuard(router)
  await router.push('/list/edit/a')
  mount(defineComponent({ components: { RouterView }, template: '<RouterView name="detail" />' }), {
    global: { plugins: [router] },
  })
  await flushPromises()
})
afterEach(() => answerLeave(false))

it('closes without asking, the edits being saved', async () => {
  await run()()
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/list')
})

it('leaves the drawer open when the action fails', async () => {
  await closeAfter(async () => false)
  expect(path()).toBe('/list/edit/a')
})

it('still closes after the user kept editing', async () => {
  const succeed = run()
  await go('/other')
  answerLeave(false)
  await flushPromises()
  await succeed()
  expect(path()).toBe('/list')
})

it('stays where the user went meanwhile, also in the drawer of another record', async () => {
  const succeed = run()
  await go('/list/edit/b')
  answerLeave(true)
  await flushPromises()
  await succeed()
  expect(path()).toBe('/list/edit/b')
  // An action in the new record closes it.
  await run()()
  expect(path()).toBe('/list')
})

it('answers an open question itself: the form is saved, or gone with its record', async () => {
  const succeed = run()
  await go('/other')
  expect(isAskingToLeave.value).toBe(true)
  await succeed()
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/other')
})

it('leaves the question open for the unsaved edits of the tab under the drawer', async () => {
  const tab = effectScope()
  tab.run(() => useUnsavedChanges({ dirty: true, stays: keepsTab }))
  const succeed = run()
  await go('/other')
  await succeed()
  expect(isAskingToLeave.value).toBe(true)
  expect(path()).toBe('/list/edit/a')
  // Kept for the tab's edits: the drawer closes, its record being saved or gone.
  answerLeave(false)
  await flushPromises()
  expect(path()).toBe('/list')
  tab.stop()
})

it('closes the drawer when the page the user went to fails to load', async () => {
  router.onError(() => {})
  const succeed = run()
  void router.push('/broken').catch(() => {})
  await flushPromises()
  await succeed()
  fail()
  await flushPromises()
  expect(path()).toBe('/list')
})

it('does not ask about saved edits when the next page loads after the answer', async () => {
  const succeed = run()
  await go('/slow')
  await succeed()
  load()
  await flushPromises()
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/slow')
})

it('leaves an open question to the user when the action fails', async () => {
  let fail!: () => void
  void closeAfter(() => new Promise((resolve) => (fail = () => resolve(false))))
  await go('/other')
  fail()
  await flushPromises()
  expect(isAskingToLeave.value).toBe(true)
  expect(path()).toBe('/list/edit/a')
})
