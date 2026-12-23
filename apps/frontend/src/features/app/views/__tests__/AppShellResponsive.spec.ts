import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { resizeWindow } from '@/tests/windowSize'
import { useShellStore } from '../../stores/shellStore'
import AppShellLayout from '../AppShellLayout.vue'

enableAutoUnmount(afterEach)

// The shell's navigation by the size of the window, around pages that are only links.

let router: Router
let wrapper: VueWrapper

const Section = { template: '<RouterLink id="to-b" to="/vpn/b">B</RouterLink>' }
const page = (name: string) => ({ template: `<h1 tabindex="-1">${name}</h1>` })
const inSection = (path: string, name: string) => ({
  path,
  components: { default: page(name), section: Section },
})

async function open(path: string, width: number, height?: number) {
  resizeWindow(width, height)
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/dashboard', component: page('Dashboard') },
      { path: '/vpn', redirect: '/vpn/a' },
      inSection('/vpn/a', 'A'),
      inSection('/vpn/b', 'B'),
      { path: '/firewall', redirect: '/firewall/a' },
      inSection('/firewall/a', 'Firewall A'),
      inSection('/firewall/b', 'Firewall B'),
      { path: '/:p(.*)*', component: page('Other') },
    ],
  })
  await router.push(path)
  const pinia = createPinia()
  setActivePinia(pinia)
  wrapper = mount(AppShellLayout, {
    attachTo: document.body,
    global: { plugins: [pinia, router], stubs: { AppTopBar: true } },
  })
  await flushPromises()
}

const path = () => router.currentRoute.value.fullPath
const main = () => wrapper.findAll('nav[aria-label="Main navigation"]')
const labels = () =>
  main()[0]!
    .findAll('.v-navigation-btn__label')
    .map((l) => l.text())
const current = () =>
  main()[0]!
    .findAll('.v-navigation-btn--active .v-navigation-btn__label')
    .map((l) => l.text())
const drawer = () => wrapper.get('#section-nav')
const isOpen = () => drawer().attributes('data-open') === 'true'
const focused = () => document.activeElement
const inert = () =>
  [wrapper.get('header'), main()[0]!, wrapper.get('main')].map((e) => e.attributes('inert'))

async function click(el: HTMLElement, init: MouseEventInit = {}) {
  el.focus()
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
  await flushPromises()
}
const sectionLink = (href: string) => main()[0]!.get<HTMLAnchorElement>(`a[href="${href}"]`).element
const more = () => main()[0]!.get<HTMLElement>('button.v-navigation-btn').element
async function chooseInMore(name: string) {
  await click(more())
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (i) => i.textContent?.trim() === name
  )
  await click(item!)
}
async function escape() {
  focused()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await flushPromises()
}

beforeEach(() => localStorage.clear())

describe('sections by window size', () => {
  const BAR = ['Dashboard', 'Reporting', 'VPN', 'Services', 'More']

  it.each([
    [320, 900],
    [839, 900],
    [844, 390],
  ])('are a bar with More at %i x %i', async (width, height) => {
    await open('/vpn/a', width, height)
    expect(main()).toHaveLength(1)
    expect(labels()).toEqual(BAR)
    expect(current()).toEqual(['VPN'])
  })

  it.each([840, 1144, 1145])('are the rail at %i', async (width) => {
    await open('/vpn/a', width)
    expect(main()).toHaveLength(1)
    expect(labels()).toHaveLength(10)
  })

  it('has the tint of the shell', async () => {
    await open('/dashboard', 390)
    useShellStore().tint = 'green'
    await flushPromises()
    expect(main()[0]!.attributes('bg-color')).toBe('tint-panel-green')
  })

  it('lists the others under More, which stands for the current one', async () => {
    await open('/firewall/a', 390)
    expect(current()).toEqual(['More'])
    // Not itself the current page.
    expect(more().getAttribute('aria-current')).toBeNull()

    await click(more())
    const items = [...document.querySelectorAll('[role="menuitem"]')]
    expect(items.map((i) => i.textContent?.trim())).toEqual([
      'Interfaces',
      'Routing',
      'Firewall',
      'Settings',
      'Power',
      'Help',
    ])
    expect(items.filter((i) => i.getAttribute('aria-current') === 'page')).toEqual([items[2]])
  })

  it('are not there while managing firewalls', async () => {
    await open('/multiadmin', 390)
    expect(main()).toHaveLength(0)
  })
})

describe('the section drawer over the page', () => {
  it.each([390, 1144])(
    'is closed on load at %i, and its button names the section',
    async (width) => {
      await open('/vpn/a', width)
      expect(isOpen()).toBe(false)
      const button = wrapper.get('header button[aria-controls="section-nav"]')
      expect(button.text()).toBe('VPN')
      expect(button.attributes('aria-label')).toBe('Show VPN navigation')
      await button.trigger('click')
      expect(isOpen()).toBe(true)
      expect(drawer().get('h2').text()).toBe('VPN')
    }
  )

  it('opens with the page of the section chosen in the rail', async () => {
    await open('/dashboard', 1000)
    await click(sectionLink('/vpn'))
    expect(path()).toBe('/vpn/a')
    expect(isOpen()).toBe(true)
    expect(drawer().element.contains(focused())).toBe(true)
    // The rest is out of reach.
    expect(inert()).toEqual(['true', 'true', 'true'])

    // Its page: the drawer closes, and the focus goes on to the page.
    await click(drawer().get<HTMLElement>('#to-b').element)
    expect(path()).toBe('/vpn/b')
    expect(isOpen()).toBe(false)
    expect(focused()).toBe(wrapper.get('main h1').element)
    expect(inert()).toEqual(['false', 'false', 'false'])
  })

  it('opens from the current section in the rail without leaving the page', async () => {
    await open('/vpn/b?q=1', 1000)
    const button = sectionLink('/vpn/b?q=1')
    await click(button)
    expect(path()).toBe('/vpn/b?q=1')
    expect(isOpen()).toBe(true)

    await escape()
    expect(isOpen()).toBe(false)
    expect(focused()).toBe(button)
  })

  it('stays closed for a section chosen in the bottom bar or its More', async () => {
    await open('/dashboard', 390)
    await click(sectionLink('/vpn'))
    expect(path()).toBe('/vpn/a')
    expect(isOpen()).toBe(false)

    // The current one leads to its first page, as elsewhere.
    await router.push('/vpn/b')
    await flushPromises()
    await click(sectionLink('/vpn'))
    expect(path()).toBe('/vpn/a')
    expect(isOpen()).toBe(false)

    await chooseInMore('Firewall')
    expect(path()).toBe('/firewall/a')
    expect(isOpen()).toBe(false)
  })

  it('stays closed on Back, and for a section opened in a new tab', async () => {
    await open('/dashboard', 1000)
    await click(sectionLink('/vpn'))
    await click(sectionLink('/dashboard'))
    router.back()
    await flushPromises()
    await flushPromises()
    expect(path()).toBe('/vpn/a')
    expect(isOpen()).toBe(false)

    await click(sectionLink('/dashboard'), { ctrlKey: true })
    await router.push('/firewall/a')
    await flushPromises()
    expect(isOpen()).toBe(false)
  })
})

describe('a section that was chosen but not opened', () => {
  it('leaves the drawer closed when another navigation took over', async () => {
    await open('/dashboard', 1000)
    let arrive = () => {}
    const held = new Promise<void>((resolve) => (arrive = resolve))
    const release = router.beforeEach(async (to) => {
      if (to.path === '/vpn/a') await held
    })
    await click(sectionLink('/vpn'))
    await router.push('/firewall/b')
    arrive()
    release()
    await flushPromises()
    expect(path()).toBe('/firewall/b')
    expect(isOpen()).toBe(false)
  })

  it('leaves the drawer closed on the next page when its own did not load', async () => {
    await open('/dashboard', 1000)
    const failed = vi.fn()
    router.onError(failed)
    const release = router.beforeEach((to) => {
      if (to.path === '/vpn/a') throw new Error('no chunk')
    })
    await click(sectionLink('/vpn'))
    expect(failed).toHaveBeenCalled()
    release()
    await router.push('/firewall/a')
    await flushPromises()
    expect(isOpen()).toBe(false)
  })

  it('leaves the drawer closed after an Alt+click, which does not navigate', async () => {
    await open('/dashboard', 1000)
    await click(sectionLink('/vpn'), { altKey: true })
    expect(path()).toBe('/dashboard')
    await router.push('/firewall/a')
    await flushPromises()
    expect(isOpen()).toBe(false)
  })
})

describe('the focus and the scroll position', () => {
  it('goes to the page when the drawer goes with its section', async () => {
    await open('/dashboard', 1000)
    await click(sectionLink('/vpn'))
    router.back()
    await flushPromises()
    await flushPromises()
    expect(path()).toBe('/dashboard')
    expect(wrapper.find('#section-nav').exists()).toBe(false)
    expect(focused()).toBe(wrapper.get('main h1').element)
  })

  it('does not scroll the page when nothing had the focus', async () => {
    await open('/vpn/a', 390)
    const heading = wrapper.get<HTMLElement>('main h1').element
    const focus = vi.spyOn(heading, 'focus')
    // As after a tap in Safari, or a swipe.
    ;(focused() as HTMLElement | null)?.blur()
    wrapper
      .get<HTMLElement>('header button[aria-controls]')
      .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(isOpen()).toBe(true)
    await escape()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('closes by a swipe, but does not open by one', async () => {
    await open('/vpn/b', 390)
    expect(drawer().attributes('touchless')).toBe('true')
    await wrapper.get('header button[aria-controls]').trigger('click')
    expect(drawer().attributes('touchless')).toBe('false')
  })
})

describe('the section drawer beside the page', () => {
  it('is open without a head, and the current section leads to its first page', async () => {
    await open('/vpn/b', 1145)
    expect(isOpen()).toBe(true)
    expect(drawer().find('h2').exists()).toBe(false)
    await click(sectionLink('/vpn'))
    expect(path()).toBe('/vpn/a')
  })

  it('keeps being collapsed through a narrower window', async () => {
    await open('/vpn/a', 1280)
    await wrapper.get('button[aria-label="Collapse VPN navigation"]').trigger('click')
    expect(drawer().attributes('data-rail')).toBe('true')

    resizeWindow(1000)
    await flushPromises()
    expect(drawer().attributes('data-rail')).toBeUndefined()
    expect(isOpen()).toBe(false)

    resizeWindow(1280)
    await flushPromises()
    expect(drawer().attributes('data-rail')).toBe('true')
    expect(isOpen()).toBe(true)
  })
})
