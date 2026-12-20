import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { ParseKeys } from 'i18next'

import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { sections } from '@/features/app/sections'
import { mockRoutes } from '@/features/mock/routes'
// The mock sections (VPN, Services, ...) still bring their own English nav labels
// and page titles: features/mock is out of scope for i18n until those sections
// leave the mock. Their real content (e.g. VPN forms) is in the catalog.
import { mockSections } from '@/features/mock/sections'
import { reportingRoutes } from '@/features/reporting/routes'
import { firewallRoutes } from '@/features/firewall/routes'
import { interfacesRoutes } from '@/features/interfaces/routes'
import { routingRoutes } from '@/features/routing/routes'
import { servicesRoutes } from '@/features/services/routes'
import { vpnRoutes } from '@/features/vpn/routes'
import { installInstanceGuard } from '@/features/multiadmin/guard'
import { multiadminRoutes } from '@/features/multiadmin/routes'
import { installSessionGuard } from '@/features/login/guard'
import { multiMode, pluginMode } from '@/lib/mode'
import type { PageKey } from '@/features/app/reconfigure/registry'
import { settingsRoutes } from '@/features/settings/routes'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey?: ParseKeys
    /** The page on screen, for what it has to apply (see `features/app/reconfigure`). */
    page?: PageKey
  }
}

const sectionPlaceholder = () => import('@/features/app/views/SectionPlaceholder.vue')

const builtSections = [
  'dashboard',
  'reporting',
  'routing',
  'firewall',
  'settings',
  'power',
  ...mockSections.map((s) => s.id),
]

// Sections without pages yet: one "Not available yet" page each.
const placeholderRoutes: RouteRecordRaw[] = sections
  .filter((s) => !builtSections.includes(s.id))
  .map((s) => ({ path: s.id, component: sectionPlaceholder }))

// URL pattern: /<tier 0>/<tier 1>/<tier 2>/<create|edit>/<id>. See
// The full tree is still to be designed.
export const buildRoutes = (multi: boolean): RouteRecordRaw[] => [
  {
    path: '/',
    component: AppShellLayout,
    children: [
      { path: '', redirect: { name: 'Dashboard' } },
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/features/dashboard/views/DashboardView.vue'),
        meta: { titleKey: 'dashboard.title' },
      },
      // From the user menu. Upstream has no API for changing a password.
      {
        path: 'password',
        component: () => import('@/features/mock/views/MockPage.vue'),
        props: { title: 'Password' },
      },
      {
        path: 'power',
        name: 'Power',
        component: () => import('@/features/power/views/PowerView.vue'),
        meta: { titleKey: 'app.sections.power.label' },
      },
      ...reportingRoutes,
      ...interfacesRoutes,
      ...routingRoutes,
      ...firewallRoutes,
      ...settingsRoutes,
      ...servicesRoutes,
      ...vpnRoutes,
      ...(multi ? multiadminRoutes : []),
      ...mockRoutes,
      ...placeholderRoutes,
    ],
  },
  // Outside the shell: the login page has no navigation. In plugin mode the
  // session guard (features/login/guard.ts) leads here.
  // Multi-admin has no firewall session, so it has no login page.
  ...(multi
    ? []
    : [
        {
          path: '/login',
          name: 'Login',
          component: () => import('@/features/login/views/LoginView.vue'),
          meta: { titleKey: 'login.title' as const },
        },
      ]),
  { path: '/:pathMatch(.*)*', redirect: { name: 'Dashboard' } },
]

export const routes = buildRoutes(multiMode)

const router = createRouter({
  // Routes stay at the root even when the build's files are not (`pnpm build:plugin`
  // serves them from /10sense/), so this is not import.meta.env.BASE_URL.
  history: createWebHistory('/'),
  routes,
})
if (multiMode) installInstanceGuard(router)
if (pluginMode) installSessionGuard(router)

export default router
