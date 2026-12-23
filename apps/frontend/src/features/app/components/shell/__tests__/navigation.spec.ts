import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { routes } from '@/router'
import { useSessionStore } from '@/store/sessionStore'
import { bus } from '@/lib/bus'
import { resizeWindow } from '@/tests/windowSize'
import AppShellLayout from '../../../views/AppShellLayout.vue'

// The navigation of a user with some privileges: plugin mode.
vi.mock('@/lib/mode', () => ({ multiMode: false, pluginMode: true }))
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), recheck: vi.fn() }))

let pinia: Pinia
let wrapper: VueWrapper

beforeEach(() => {
  resizeWindow(1280)
  vi.clearAllMocks()
  bus.all.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(() => wrapper.unmount())

async function open(path: string, access: string[]) {
  vi.mocked(getJson).mockImplementation(async (url) => {
    if (url !== '/tensense/session/get') throw new Error('not in this test')
    return { username: 'user', csrf: 't', password_change_required: '0', access }
  })
  await useSessionStore().refresh()
  const router = createRouter({
    history: createMemoryHistory(),
    // The shell is under test: its own route would mount it again.
    routes,
  })
  await router.push(path)
  wrapper = mount(
    { template: '<v-app><RouterView /></v-app>' },
    { global: { plugins: [router, pinia] } }
  )
  await vi.dynamicImportSettled()
  await flushPromises()
}

const links = (label: string) =>
  wrapper.findAll(`nav[aria-label="${label}"] a`).map((a) => a.attributes('href'))

// The top bar's buttons, before the firewall has answered.
const UPDATES = 'The update status is not known yet'
const SYSTEM_STATUS = 'Show system status'

const ALIASES = ['ui/firewall/alias/*', 'api/firewall/alias/*']

describe('navigation of a restricted user', () => {
  it('shows only the sections, pages and tabs they can open', async () => {
    await open('/firewall/log-files/live', [
      ...ALIASES,
      'api/diagnostics/firewall/log*',
      'api/diagnostics/log/core/firewall/*',
    ])
    expect(wrapper.findComponent(AppShellLayout).exists()).toBe(true)
    expect(links('Main navigation')).toEqual(['/firewall', '/help'])
    expect(links('Firewall navigation')).toEqual(['/firewall/aliases', '/firewall/log-files'])
    expect(links('Log file views')).toEqual([
      '/firewall/log-files/general',
      '/firewall/log-files/live',
    ])
    // Counted for the menu's Migration assistant only.
    expect(vi.mocked(getJson).mock.calls.flat()).not.toContain('/firewall/migration/count_rules')
  })

  it.each([
    ['neither updates nor system status', [], [], []],
    ['updates', ['api/core/firmware/*'], [UPDATES], ['/core/firmware/status']],
    ['system status', ['api/core/system/status*'], [SYSTEM_STATUS], ['/core/system/status']],
  ])('offers and reads %s in the top bar with that privilege', async (_, access, shown, read) => {
    await open('/firewall/aliases/actions', [...ALIASES, ...access])
    bus.emit('system:changed')
    await flushPromises()
    const names = wrapper
      .findAll('header button')
      .map((b) => b.attributes('aria-label') ?? b.text())
    expect(names.filter((name) => [UPDATES, SYSTEM_STATUS].includes(name))).toEqual(shown)
    // Not the health check's, which asks once whether the firewall has booted, for no page.
    const requests = vi
      .mocked(getJson)
      .mock.calls.filter(([url, , query]) => url !== '/core/system/status' || query)
      .map(([url]): string => url)
    expect(
      ['/core/firmware/status', '/core/system/status'].filter((url) => requests.includes(url))
    ).toEqual(read)
  })

  it('says so in place of a page without access, and keeps the navigation', async () => {
    await open('/firewall/categories', ALIASES)
    expect(wrapper.get('main h1').text()).toBe("You don't have access to this page")
    expect(links('Firewall navigation')).toEqual(['/firewall/aliases'])
  })

  it('has no section menu where the user can open none of its pages', async () => {
    await open('/reporting/traffic/graph', ALIASES)
    expect(wrapper.get('main h1').text()).toBe("You don't have access to this page")
    expect(wrapper.find('#section-nav').exists()).toBe(false)
    expect(links('Main navigation')).toEqual(['/firewall', '/help'])
  })
})
