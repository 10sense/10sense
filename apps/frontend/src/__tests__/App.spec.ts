import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { listInstances } from '@/lib/multiadminApi'
import { tintThemeColors } from '@/features/app/shellTints'
import { useShellStore } from '@/features/app/stores/shellStore'
import { useInstanceStore } from '@/store/instanceStore'
import { useSessionStore } from '@/store/sessionStore'
import App from '../App.vue'

const mode = vi.hoisted(() => ({ multi: false }))
vi.mock('@/lib/mode', () => ({
  get multiMode() {
    return mode.multi
  },
  pluginMode: false,
}))
vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
vi.mock('@/lib/multiadminApi', () => ({ listInstances: vi.fn() }))

const session = (fields: object = {}) => ({
  username: 'admin',
  csrf: 'token',
  password_change_required: '0',
  ...fields,
})

async function open(path = '/dashboard') {
  const component = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/dashboard', component, meta: { titleKey: 'dashboard.title' } },
      { path: '/untitled', component },
    ],
  })
  await router.push(path)
  mount(App, { global: { plugins: [router], stubs: { ToastQueue: true } } })
  await flushPromises()
}

beforeEach(() => {
  mode.multi = false
  sessionStorage.clear()
  document.title = ''
})

describe('page title', () => {
  it('starts with the hostname the session names', async () => {
    vi.mocked(getJson).mockResolvedValue(session({ hostname: 'fw1' }))
    await useSessionStore().refresh()
    await open()
    expect(document.title).toBe('fw1 · Dashboard · OPNsense')
  })

  it('has the hostname on a page without a title', async () => {
    vi.mocked(getJson).mockResolvedValue(session({ hostname: 'fw1' }))
    await useSessionStore().refresh()
    await open('/untitled')
    expect(document.title).toBe('fw1 · OPNsense')
  })

  it.each([
    ['an older plugin', session()],
    ['an empty hostname', session({ hostname: '' })],
  ])('leaves the hostname out with %s', async (_, answer) => {
    vi.mocked(getJson).mockResolvedValue(answer)
    await useSessionStore().refresh()
    await open()
    expect(document.title).toBe('Dashboard · OPNsense')
  })

  it('loses the hostname when the session ends', async () => {
    vi.mocked(getJson).mockResolvedValue(session({ hostname: 'fw1' }))
    const store = useSessionStore()
    await store.refresh()
    await open()
    store.signedOut()
    await flushPromises()
    expect(document.title).toBe('Dashboard · OPNsense')
  })

  it('multi-admin: starts with the name of the selected instance, as it is', async () => {
    mode.multi = true
    vi.mocked(listInstances).mockResolvedValue([
      { id: 'a', name: 'Lab & <home>', url: 'https://fw01', enabled: true },
    ])
    const instances = useInstanceStore()
    await instances.ensureLoaded()
    await open()
    expect(document.title).toBe('Dashboard · OPNsense')

    instances.currentId = 'a'
    await flushPromises()
    expect(document.title).toBe('Lab & <home> · Dashboard · OPNsense')
  })
})

describe('theme colour', () => {
  it("is the top bar's colour, also after the theme or the tint changes", async () => {
    document.head.innerHTML = '<meta name="theme-color" content="" />'
    const colour = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
    const shell = useShellStore()
    shell.dark = false
    await open()
    expect(colour()).toBe('#EEEEEE')

    shell.dark = true
    await flushPromises()
    expect(colour()).toBe('#424242')

    shell.tint = 'green'
    await flushPromises()
    expect(colour()).toBe(tintThemeColors('dark')['tint-bar-green'])

    shell.tint = null
    await flushPromises()
    expect(colour()).toBe('#424242')
  })
})
