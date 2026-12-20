import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import type { UpdateAvailability } from '@/features/settings/updates/updateStatus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useUpdateAvailabilityStore } from '../../../stores/updateAvailabilityStore'
import UpdateNotification from '../UpdateNotification.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

async function render(availability: UpdateAvailability) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/dashboard')
  const pinia = createPinia()
  setActivePinia(pinia)
  useUpdateAvailabilityStore().availability = availability
  // The job store is not under test: it neither polls nor asks the firewall here.
  const job = useFirmwareJobStore()
  const unfollow = vi.fn()
  const follow = vi.spyOn(job, 'follow').mockReturnValue(unfollow)
  const start = vi.spyOn(job, 'start').mockImplementation(async () => {
    job.status = 'running'
    return true
  })
  const wrapper = mount(UpdateNotification, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  })
  const button = wrapper.get('button')
  return { wrapper, button, router, job, follow, unfollow, start }
}

/** Opens the menu and returns it (in Vuetify's overlay container, outside the wrapper). */
async function openMenu(availability: UpdateAvailability) {
  const rendered = await render(availability)
  await rendered.button.trigger('click')
  await flushPromises()
  const menu = () => new DOMWrapper(document.querySelector<HTMLElement>('[role=dialog]')!)
  return { ...rendered, menu }
}

const actions = (menu: DOMWrapper<HTMLElement>) => menu.findAll('.v-btn')

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('UpdateNotification', () => {
  it('names its button in a tooltip, not a title', async () => {
    const { button } = await render({ kind: 'updates', version: '26.7.10' })
    expect(button.attributes('title')).toBeUndefined()
    await button.trigger('mouseenter')
    await vi.waitFor(() =>
      expect(document.querySelector('.v-tooltip')?.textContent).toBe(
        'Updates to 26.7.10 are available to install'
      )
    )
  })

  it.each([
    [{ kind: 'updates', version: '26.7.10' }, 'Updates to 26.7.10 are available to install'],
    [{ kind: 'updates', version: '' }, 'Updates are available to install'],
    [{ kind: 'upgrade', version: '27.1' }, 'Major release 27.1 is available to install'],
    [{ kind: 'upgrade', version: '' }, 'A new major release is available to install'],
    [{ kind: 'release', version: '26.7.10' }, 'Release 26.7.10 is out'],
    [{ kind: 'current', version: '' }, 'The firmware is up to date'],
    [{ kind: 'unchecked', version: '' }, 'Updates have not been checked for'],
    [{ kind: 'error', version: '' }, 'The last check for updates failed'],
    [{ kind: 'none', version: '' }, 'The update status is not known yet'],
  ] as const)('is always there, a menu button named for %o', async (availability, label) => {
    const { wrapper, button } = await render(availability)
    expect(wrapper.find('a').exists()).toBe(false)
    expect(button.attributes('aria-label')).toBe(label)
    expect(button.attributes('aria-haspopup')).toBe('dialog')
  })

  it('has a badge, which says what the button says, only for something to install', async () => {
    const { wrapper } = await render({ kind: 'updates', version: '26.7.10' })
    const dot = wrapper.get('.v-badge__badge')
    expect(dot.isVisible()).toBe(true)
    expect(dot.attributes('aria-label')).toBe('Updates to 26.7.10 are available to install')
    for (const kind of ['release', 'current', 'unchecked'] as const) {
      // Vuetify keeps a hidden badge (v-show).
      const other = (await render({ kind, version: '' })).wrapper.find('.v-badge__badge')
      expect(other.exists() && other.isVisible()).toBe(false)
    }
  })

  it('tells the kinds apart by icon, the ones without a result least prominent', async () => {
    const path = async (kind: UpdateAvailability['kind']) =>
      (await render({ kind, version: '' })).button.get('svg path').attributes('d')
    const paths = new Set(
      await Promise.all((['updates', 'release', 'current', 'unchecked'] as const).map(path))
    )
    expect(paths.size).toBe(4)
    expect(await path('none')).toBe(await path('unchecked'))
    expect(await path('error')).toBe(await path('unchecked'))
    const unchecked = (await render({ kind: 'unchecked', version: '' })).button
    expect(unchecked.get('.v-icon').classes()).toContain('text-medium-emphasis')
    const current = (await render({ kind: 'current', version: '' })).button
    expect(current.get('.v-icon').classes()).not.toContain('text-medium-emphasis')
  })

  it('opens a menu instead of a page, which says that the system is up to date', async () => {
    const { menu, router } = await openMenu({ kind: 'current', version: '' })
    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(menu().text()).toContain('The system is up to date.')
    expect(menu().find('.text-success').exists()).toBe(true)
    expect(actions(menu())).toHaveLength(0)
  })

  it.each([
    [{ kind: 'updates', version: '' }, 'Details...', '/settings/updates/status/update'],
    [{ kind: 'upgrade', version: '27.1' }, 'Details...', '/settings/updates/status/update'],
    [{ kind: 'release', version: '26.7.10' }, 'Open Firmware', '/settings/updates/status'],
  ] as const)('links %o to Firmware', async (availability, label, href) => {
    const { menu } = await openMenu(availability)
    const [link] = actions(menu())
    expect(link!.element.tagName).toBe('A')
    expect(link!.text()).toBe(label)
    expect(link!.attributes('href')).toBe(href)
  })

  it.each([
    { kind: 'unchecked', version: '' },
    { kind: 'none', version: '' },
  ] as const)('offers a check for %o, which runs in place', async (availability) => {
    const { menu, router, start } = await openMenu(availability)
    expect(menu().text()).toContain('Updates have not been checked for')
    const [button] = actions(menu())
    expect(button!.element.tagName).toBe('BUTTON')
    expect(button!.text()).toBe('Check for updates')

    await button!.trigger('click')
    await flushPromises()
    expect(start).toHaveBeenCalledExactlyOnceWith('check')
    expect(router.currentRoute.value.path).toBe('/dashboard')
    const busy = actions(menu())[0]!
    expect(busy.attributes('aria-busy')).toBe('true')
    expect(busy.find('.v-progress-circular').exists()).toBe(true)
  })

  it('says why the last check failed, and offers another or the Firmware settings', async () => {
    const { menu } = await openMenu({ kind: 'error', version: '', message: text('aborted') })
    expect(menu().text()).toContain('The last check for updates failed')
    expect(menu().text()).toContain('aborted')
    const [check, settings] = actions(menu())
    expect(check!.text()).toBe('Check for updates')
    expect(settings!.element.tagName).toBe('A')
    expect(settings!.text()).toBe('Settings')
    expect(settings!.attributes('href')).toBe('/settings/updates/settings')
  })

  it('links to Firmware, not a check, while a job runs that it did not start', async () => {
    const { menu, job } = await openMenu({ kind: 'unchecked', version: '' })
    job.status = 'running'
    job.title = text('Installing os-x')
    await flushPromises()
    const [link] = actions(menu())
    expect(link!.element.tagName).toBe('A')
    expect(link!.attributes('href')).toBe('/settings/updates/status')
    expect(link!.text()).toBe('Installing os-x')
    expect(link!.find('.v-progress-circular').exists()).toBe(true)
  })

  it('follows the job while open, and while its own check runs', async () => {
    const { button, menu, job, follow, unfollow } = await openMenu({
      kind: 'unchecked',
      version: '',
    })
    expect(follow).toHaveBeenCalledOnce()

    await actions(menu())[0]!.trigger('click')
    await flushPromises()
    // Closed: the check still runs, and is followed.
    await button.trigger('click')
    await flushPromises()
    expect(unfollow).not.toHaveBeenCalled()

    job.status = 'done'
    await flushPromises()
    expect(unfollow).toHaveBeenCalledOnce()
  })
})
