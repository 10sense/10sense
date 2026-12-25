import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { connectionPartPath, editPath, vpnPaths } from '../../../paths'
import { useConnectionsStore } from '../../stores/connections'
import ConnectionEditor from '../ConnectionEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const connection = editPath(vpnPaths.ipsecConnections, 'r1')
const addLocal = connectionPartPath('r1', 'local')
let router: Router

const description = () =>
  document.querySelector<HTMLInputElement>('input#ipsec-connection-description')
const dialog = () => document.querySelector('.v-dialog .v-overlay__content')
const press = async (label: string) => {
  const button = [...dialog()!.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === label
  )
  button!.click()
  await flushPromises()
}
const edit = async () => {
  description()!.value = 'Edited'
  description()!.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
const follow = async (path: string) => {
  const link = document.querySelector<HTMLAnchorElement>(`a[href="${path}"]`)!
  link.focus()
  link.click()
  await flushPromises()
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path.includes('/search_') ? { rows: [] } : { connection: { description: 'Lab' } }
    )
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: `${vpnPaths.ipsecConnections}/edit/:id`,
        component: ConnectionEditor,
        props: true,
      },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(connection)
  mount(RouterView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
})

it('opens a part at once without unsaved edits', async () => {
  await follow(addLocal)
  expect(router.currentRoute.value.path).toBe(addLocal)
})

it('asks before a part takes the place of unsaved edits, and keeps them', async () => {
  await edit()
  await follow(addLocal)
  expect(dialog()?.textContent).toContain('Discard unsaved changes?')
  expect(router.currentRoute.value.path).toBe(connection)
  await press('Keep editing')
  expect(router.currentRoute.value.path).toBe(connection)
  expect(description()!.value).toBe('Edited')
  expect(document.activeElement?.getAttribute('href')).toBe(addLocal)
  // It asks again the next time.
  await follow(addLocal)
  await press('Discard changes')
  expect(router.currentRoute.value.path).toBe(addLocal)
})

it('closes to the list without asking, as every drawer does', async () => {
  await edit()
  await router.push(vpnPaths.ipsecConnections)
  expect(router.currentRoute.value.path).toBe(vpnPaths.ipsecConnections)
})

it('does not ask while the edits are being saved, and stays on the part then', async () => {
  let saved: (answer: unknown) => void = () => {}
  vi.mocked(postJson).mockImplementation((path) =>
    path.includes('set_connection')
      ? new Promise((resolve) => (saved = resolve))
      : Promise.resolve({ result: 'saved' })
  )
  await edit()
  void useConnectionsStore().editor.save({ description: 'Edited' })
  await flushPromises()
  await follow(addLocal)
  expect(router.currentRoute.value.path).toBe(addLocal)
  saved({ result: 'saved' })
  await flushPromises()
  expect(router.currentRoute.value.path).toBe(addLocal)
})

it('gives the focus to the drawer when no link had it', async () => {
  await edit()
  ;(document.activeElement as HTMLElement | null)?.blur()
  void router.push(addLocal)
  await flushPromises()
  await press('Keep editing')
  expect(document.activeElement?.closest('[role="dialog"]')).not.toBeNull()
  expect(document.activeElement?.tagName).toBe('H2')
})

it('keeps the edits on Escape while the focus is still in the drawer', async () => {
  await edit()
  await follow(addLocal)
  const link = document.querySelector<HTMLAnchorElement>(`a[href="${addLocal}"]`)!
  link.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  )
  await flushPromises()
  expect(router.currentRoute.value.path).toBe(connection)
  expect(description()!.value).toBe('Edited')
})
