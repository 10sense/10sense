/*
 * The URLs of the Firewall section built so far, and what each shows. Later
 * stages of #70 add their pages here.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw } from 'vue-router'
import { i18next } from '@shared/i18n'
import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { routes } from '@/router'

const tabs: [path: string, label: string, documentTitle: string][] = [
  ['/firewall/settings/schedules', 'Schedules', 'Schedules · Firewall settings'],
  ['/firewall/settings/normalization', 'Normalization', 'Normalization · Firewall settings'],
  ['/firewall/settings/advanced', 'Advanced', 'Advanced · Firewall settings'],
]

/** Lists with a create drawer, and its title. */
const creates = {
  '/firewall/settings/schedules': 'New schedule',
  '/firewall/settings/normalization': 'New scrub rule',
}

// The app's own routes, with the shell replaced by its bare regions.
const Regions = defineComponent({
  render: () => [
    h('div', { id: 'section' }, h(RouterView, { name: 'section' })),
    h('main', h(RouterView)),
    h(RouterView, { name: 'detail' }),
  ],
})
const testRoutes = routes.map(
  (r) => (r.component === AppShellLayout ? { ...r, component: Regions } : r) as RouteRecordRaw
)
const router = createRouter({ history: createMemoryHistory(), routes: testRoutes })
let wrapper: VueWrapper

beforeAll(async () => {
  await router.push('/firewall')
  wrapper = mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
})
afterAll(() => wrapper.unmount())

async function open(path: string) {
  await router.push(path)
  await flushPromises()
}

const drawer = () => document.querySelector('.detail-drawer')

describe('firewall routes', () => {
  it('covers exactly the pages built so far', () => {
    const actual = [...new Set(router.getRoutes().map((r) => r.path))].filter((path) =>
      path.startsWith('/firewall')
    )
    const expected = [
      '/firewall',
      '/firewall/settings',
      ...tabs.map(([path]) => path),
      ...Object.keys(creates).map((list) => `${list}/create`),
    ]
    expect(actual.sort()).toEqual(expected.sort())
  })

  it.each([
    ['/firewall', '/firewall/settings/schedules'],
    ['/firewall/settings', '/firewall/settings/schedules'],
  ])('%s opens %s', async (path, target) => {
    await open(path)
    expect(router.currentRoute.value.path).toBe(target)
  })

  it.each(tabs)('%s shows the Settings page and its tabs', async (path) => {
    await open(path)
    const main = wrapper.get('main')
    expect(wrapper.find('#section [role="list"]').exists()).toBe(true)
    expect(main.get('h1').text()).toBe('Settings')
    const links = main.findAll('nav a')
    expect(links.map((a) => [a.attributes('href'), a.text()])).toEqual(
      tabs.map(([tab, label]) => [tab, label])
    )
    const current = links.filter((a) => a.attributes('aria-current') === 'page')
    expect(current.map((a) => a.attributes('href'))).toEqual([path])
    expect(drawer()).toBeNull()
  })

  it.each(tabs)('%s names the tab in the document title', (path, _, title) => {
    const key = router.resolve(path).meta.titleKey
    expect(key && i18next.t(key)).toBe(title)
  })

  it.each(Object.entries(creates))('%s/create opens the drawer "%s"', async (list, title) => {
    await open(`${list}/create`)
    expect(drawer()?.querySelector('h2')?.textContent).toBe(title)
    expect(router.resolve(`${list}/create`).meta.titleKey).toBe(router.resolve(list).meta.titleKey)
  })
})
