import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { instanceStatus, listInstances } from '@/lib/multiadminApi'
import { postJson } from '@/lib/api'
import { reloadTo } from '@/lib/reload'
import AppTopBar from '../AppTopBar.vue'

const mode = vi.hoisted(() => ({ multi: false, plugin: false }))
vi.mock('@/lib/mode', () => ({
  get multiMode() {
    return mode.multi
  },
  get pluginMode() {
    return mode.plugin
  },
}))
vi.mock('@/lib/multiadminApi', () => ({
  listInstances: vi.fn(),
  instanceStatus: vi.fn(),
  deleteInstance: vi.fn(),
}))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const fw = (id: string, name: string, enabled = true) => ({
  id,
  name,
  url: `https://${name}`,
  enabled,
})

async function topBar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/dashboard')
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(AppTopBar, {
    global: { plugins: [pinia, router], stubs: { PendingIndicator: true } },
  })
  await flushPromises()
  return wrapper
}

/** Opens the instance menu and returns it (in Vuetify's overlay container, outside the wrapper). */
async function openMenu(wrapper: Awaited<ReturnType<typeof topBar>>) {
  await wrapper.get('[data-testid="instance-menu"] button').trigger('click')
  await flushPromises()
  return new DOMWrapper(document.querySelector<HTMLElement>('[role=menu]')!)
}

const entry = (menu: Awaited<ReturnType<typeof openMenu>>, name: string) => {
  const found = menu.findAll('[role=menuitem]').find((i) => i.text().includes(name))
  if (!found) throw new Error(`no menu entry for ${name}`)
  return found
}

beforeEach(() => {
  vi.resetAllMocks()
  mode.multi = false
  mode.plugin = false
  vi.mocked(listInstances).mockResolvedValue([
    fw('a', 'fw01'),
    fw('b', 'fw02'),
    fw('c', 'fw03', false),
  ])
  vi.mocked(instanceStatus).mockImplementation(async (id) => ({
    status: id === 'a' ? 'online' : 'offline',
  }))
})

describe('AppTopBar', () => {
  it.each([
    ['single', false],
    ['multi', true],
  ])('%s: shows the identity; the logo is the rail’s', async (_, multi) => {
    mode.multi = multi
    const wrapper = await topBar()
    expect(wrapper.text()).toContain(multi ? 'Select an instance' : window.location.hostname)
    expect(wrapper.find('svg[aria-label="OPNsense"]').exists()).toBe(false)
  })

  it('single: shows the identity and user menu, no instance menu', async () => {
    const wrapper = await topBar()
    expect(wrapper.text()).toContain(window.location.hostname)
    expect(wrapper.find('button[aria-label="User menu"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="instance-menu"]').exists()).toBe(false)
    expect(listInstances).not.toHaveBeenCalled()
  })

  it.each([
    ['plugin mode: offers a password change and logout', true],
    ['with an API key: has no password or logout', false],
  ])('%s', async (_, plugin) => {
    mode.plugin = plugin
    const wrapper = await topBar()
    await wrapper.get('button[aria-label="User menu"]').trigger('click')
    await flushPromises()
    const menu = document.querySelector('[role=menu]')!.textContent
    expect(menu.includes('Change password')).toBe(plugin)
    expect(menu.includes('Logout')).toBe(plugin)
    // Takes the menu, which is outside the wrapper, with it.
    wrapper.unmount()
  })

  it('plugin mode: changes the password in a dialog, which closes once saved', async () => {
    mode.plugin = true
    const wrapper = await topBar()
    await wrapper.get('button[aria-label="User menu"]').trigger('click')
    await flushPromises()
    const item = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((i) =>
      i.textContent.includes('Change password')
    )!
    await new DOMWrapper(item).trigger('click')
    await flushPromises()

    const dialog = new DOMWrapper(document.querySelector<HTMLElement>('[role=dialog]')!)
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await dialog.get('#current-password').setValue('old')
    await dialog.get('#new-password').setValue('newer')
    await dialog.get('#confirm-password').setValue('newer')
    await dialog.get('form').trigger('submit')
    await flushPromises()

    expect(postJson).toHaveBeenCalledWith('/tensense/account/password', {
      account: { current: 'old', password: 'newer', confirm: 'newer' },
    })
    await vi.waitFor(() => expect(document.querySelector('#current-password')).toBeNull())
    wrapper.unmount()
  })

  it('multi: hides the user menu, keeps the theme button', async () => {
    mode.multi = true
    const wrapper = await topBar()
    expect(wrapper.text()).not.toContain('User menu')
    expect(wrapper.find('button[aria-label="Appearance"]').exists()).toBe(true)
  })

  it('multi: asks to select an instance when none is', async () => {
    mode.multi = true
    const wrapper = await topBar()
    expect(wrapper.get('[data-testid="instance-menu"] button').text()).toContain(
      'Select an instance'
    )
  })

  it('multi: lists enabled instances and marks the current one', async () => {
    mode.multi = true
    sessionStorage.setItem('10sense.instance', 'a')
    const wrapper = await topBar()
    expect(wrapper.get('[data-testid="instance-menu"] button').text()).toContain('fw01')
    const menu = await openMenu(wrapper)
    expect(menu.text()).toContain('fw02')
    expect(menu.text()).not.toContain('fw03')
    expect(entry(menu, 'fw01').attributes('aria-current')).toBe('true')
    expect(entry(menu, 'fw02').attributes('aria-current')).toBeUndefined()
    expect(entry(menu, 'fw02').text()).toContain('Offline')
  })

  it('multi: checks the statuses again when the menu opens', async () => {
    mode.multi = true
    const wrapper = await topBar()
    vi.mocked(instanceStatus).mockClear()
    await openMenu(wrapper)
    expect(instanceStatus).toHaveBeenCalledTimes(2)
  })

  it('multi: choosing another connects; choosing the current one does nothing', async () => {
    mode.multi = true
    sessionStorage.setItem('10sense.instance', 'a')
    const menu = await openMenu(await topBar())
    await entry(menu, 'fw01').trigger('click')
    expect(reloadTo).not.toHaveBeenCalled()
    await entry(menu, 'fw02').trigger('click')
    expect(reloadTo).toHaveBeenCalledWith('/dashboard')
    expect(sessionStorage.getItem('10sense.instance')).toBe('b')
  })

  it('multi: Edit instances links to /multiadmin', async () => {
    mode.multi = true
    const menu = await openMenu(await topBar())
    expect(entry(menu, 'Edit instances').attributes('href')).toBe('/multiadmin')
  })
})

describe('AppTopBar bug report', () => {
  it.each([true, false])('is offered in every build (multi-admin: %s)', async (multi) => {
    mode.multi = multi
    vi.mocked(listInstances).mockResolvedValue([])
    const wrapper = await topBar()
    expect(wrapper.find('button[aria-label="Report a bug"]').exists()).toBe(true)
    mode.multi = false
  })
})
