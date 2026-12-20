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

  it('shows the worst level as a silent dot outside the button, which names it', async () => {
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
    const dot = wrapper.get('.v-badge__badge')
    expect(dot.isVisible()).toBe(true)
    // Not clipped by the button's overflow.
    expect(wrapper.get('button').find('.v-badge__badge').exists()).toBe(false)
    expect(dot.attributes()).toMatchObject({ role: 'presentation', 'aria-live': 'off' })
    expect(dot.attributes('aria-label')).toBe('')
    expect(wrapper.get('button .d-sr-only').text()).toMatch(/^Show system status \(.+ pending\)$/)
  })

  it('dismisses a message from its item', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const menu = await openMenu()
    await menu.get('button[aria-label=Dismiss]').trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledOnce()
  })
})
