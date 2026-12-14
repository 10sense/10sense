import type { RouteRecordRaw } from 'vue-router'
import type { NavGroupDef, PanelTabDef } from '@/features/app/nav'
import { mockSections } from './sections'
import type { MockSection, MockSectionPage, MockView } from './types'

const section = () => import('./views/MockSectionNav.vue')
const mockPage = () => import('./views/MockPage.vue')
const mockDrawer = () => import('./views/MockDrawer.vue')

function navGroupsOf({ id, groups }: MockSection): NavGroupDef[] {
  return groups.map((group) => ({
    heading: group.heading,
    items: group.pages.map((p) => ({
      label: p.label,
      icon: p.icon,
      ...(p.href ? { href: p.href } : { to: `/${id}/${p.id}` }),
    })),
  }))
}

/**
 * The navigation of a mocked section, for the routes of its real pages
 * (`implemented`): their `section` component and its props.
 */
export function mockSectionNav(id: string) {
  const mocked = mockSections.find((s) => s.id === id)
  if (!mocked) throw new Error(`No mocked section "${id}".`)
  return { component: section, props: { label: mocked.label, groups: navGroupsOf(mocked) } }
}

function sectionRoutes(mocked: MockSection): RouteRecordRaw[] {
  const { id, label, groups } = mocked
  const navGroups = navGroupsOf(mocked)

  /** Flat records: tier 1 and L, plus D on a drawer page's edit route. */
  function records(
    path: string,
    title: string,
    view: MockView,
    tabs?: PanelTabDef[]
  ): RouteRecordRaw[] {
    const components = { section, default: mockPage }
    const props = { section: { label, groups: navGroups }, default: { title, view, tabs } }
    const list = { path, components, props }
    const drawers: RouteRecordRaw[] = []
    if (view.createDrawer) {
      drawers.push({
        path: `${path}/create`,
        components: { ...components, detail: mockDrawer },
        props: { ...props, detail: { view, closeTo: path, create: true } },
      })
    }
    if (view.drawer) {
      drawers.push({
        path: `${path}/edit/:id`,
        components: { ...components, detail: mockDrawer },
        props: { ...props, detail: { view, closeTo: path } },
      })
    }
    return [list, ...drawers]
  }

  function pageRoutes(p: MockSectionPage): RouteRecordRaw[] {
    const base = `/${id}/${p.id}`
    if (!p.tabs) return records(base, p.label, p)
    const tabs = p.tabs.map((tab) => ({ label: tab.label, to: `${base}/${tab.id}` }))
    // A page with real tabs has its redirect among the feature's routes.
    const mixed = p.tabs.some((tab) => tab.implemented)
    return [
      ...(mixed ? [] : [{ path: base, redirect: `${base}/${p.tabs[0]!.id}` }]),
      ...p.tabs
        .filter((tab) => !tab.implemented)
        .flatMap((tab) => records(`${base}/${tab.id}`, p.label, tab, tabs)),
    ]
  }

  const pages = groups.flatMap((group) => group.pages).filter((p) => !p.href)
  return [
    { path: `/${id}`, redirect: `/${id}/${pages[0]!.id}` },
    ...pages.filter((p) => !p.implemented).flatMap(pageRoutes),
  ]
}

export const mockRoutes: RouteRecordRaw[] = mockSections.flatMap(sectionRoutes)
