import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { effectScope, type EffectScope } from 'vue'
import { answerLeave, installLeaveGuard, useUnsavedChanges } from '../../leaveGuard'
import DiscardDialog from '../DiscardDialog.vue'

enableAutoUnmount(afterEach)

let router: Router
let scope: EffectScope
const path = () => router.currentRoute.value.path
const dialog = () =>
  document.querySelector<HTMLElement>(
    '.v-overlay--active [role=dialog], [role=dialog].v-overlay--active'
  )
const button = (label: string) =>
  [...dialog()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!

beforeEach(async () => {
  document.body.innerHTML = '<main tabindex="-1"><button id="link">Elsewhere</button></main>'
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  installLeaveGuard(router)
  await router.push('/form')
  scope = effectScope()
  scope.run(() => useUnsavedChanges({ dirty: true, stays: () => false }))
  mount(DiscardDialog, { attachTo: document.body, global: { plugins: [router] } })
  document.getElementById('link')!.focus()
  void router.push('/other')
  await flushPromises()
})
afterEach(() => {
  answerLeave(false)
  scope.stop()
})

describe('DiscardDialog', () => {
  it('asks, with the focus on "Keep editing"', async () => {
    expect(dialog()!.textContent).toContain('Discard changes?')
    expect(dialog()!.textContent).toContain('Your unsaved changes will be lost.')
    await vi.waitFor(() => expect(document.activeElement).toBe(button('Keep editing')))
  })

  it('"Keep editing" stays and gives the focus back', async () => {
    button('Keep editing').click()
    await flushPromises()
    expect(path()).toBe('/form')
    expect(dialog()).toBeNull()
    expect(document.activeElement?.id).toBe('link')
  })

  it('"Discard" leaves', async () => {
    button('Discard').click()
    await flushPromises()
    expect(path()).toBe('/other')
    expect(dialog()).toBeNull()
  })

  it('Escape stays', async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(path()).toBe('/form')
    expect(dialog()).toBeNull()
  })

  it('a click beside it stays', async () => {
    const scrim = document.querySelector<HTMLElement>('.v-overlay__scrim')!
    scrim.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    scrim.click()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(path()).toBe('/form')
  })
})
