import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import all from '@/tests/fixtures/app/core-system-status-all.handmade.json'
import SystemStatusMenu from '../SystemStatusMenu.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** Opens the menu and returns it (in Vuetify's overlay container, outside the wrapper). */
async function openMenu() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/dashboard')
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(SystemStatusMenu, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  })
  await flushPromises()
  await wrapper.get('button').trigger('click')
  await flushPromises()
  return new DOMWrapper(document.querySelector<HTMLElement>('[role=dialog]')!)
}

beforeEach(() => {
  vi.resetAllMocks()
  document.body.innerHTML = ''
  vi.mocked(getJson).mockResolvedValue(all)
})

describe('SystemStatusMenu', () => {
  it('lists each message as a tinted item with an icon that names its level', async () => {
    const menu = await openMenu()
    const items = menu.findAll('.v-list-item')
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item.classes()).toContain('v-list-item--variant-tonal')
      const level = item.get('[role=img]').attributes('aria-label')
      const color = { Error: 'error', Warning: 'warning', Notice: 'info', OK: 'grey' }[level!]
      expect(item.classes()).toContain(`text-${color}`)
    }
  })

  it('dismisses a message from its item', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const menu = await openMenu()
    await menu.get('button[aria-label=Dismiss]').trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledOnce()
  })
})
