import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { ParseKeys } from 'i18next'

import { withAccess, type AccessMap, type PageNeeds } from '@/features/app/access'
import { keepHistoryInStep } from '@/features/app/historyInStep'
import { installLeaveGuard } from '@/features/app/leaveGuard'
import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { helpAccess } from '@/features/help/access'
import { helpRoutes } from '@/features/help/routes'
import { reportingAccess } from '@/features/reporting/access'
import { reportingRoutes } from '@/features/reporting/routes'
import { firewallAccess } from '@/features/firewall/access'
import { firewallRoutes } from '@/features/firewall/routes'
import { interfacesAccess } from '@/features/interfaces/access'
import { interfacesRoutes } from '@/features/interfaces/routes'
import { routingAccess } from '@/features/routing/access'
import { routingRoutes } from '@/features/routing/routes'
import { servicesAccess } from '@/features/services/access'
import { servicesRoutes } from '@/features/services/routes'
import { vpnAccess } from '@/features/vpn/access'
import { vpnRoutes } from '@/features/vpn/routes'
import { installInstanceGuard } from '@/features/multiadmin/guard'
import { multiadminRoutes } from '@/features/multiadmin/routes'
import { installSessionGuard } from '@/features/login/guard'
import { multiMode, pluginMode } from '@/lib/mode'
import type { PageKey } from '@/features/app/reconfigure/registry'
import { settingsAccess } from '@/features/settings/access'
import { settingsRoutes } from '@/features/settings/routes'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey?: ParseKeys
    /** The page on screen, for what it has to apply (see `features/app/reconfigure`). */
    page?: PageKey
    /** The URLs of the firewall that the page needs, from the sections' access.ts. */
    access?: PageNeeds
  }
}

/** What each page needs (see `AccessMap`). A page that is not here is shown to everyone. */
export const access: AccessMap = {
  '/dashboard': ['/api/diagnostics/system/system_information'],
  '/power': [['/api/core/system/halt', '/api/core/system/reboot']],
  ...reportingAccess,
  ...interfacesAccess,
  ...routingAccess,
  ...firewallAccess,
  ...settingsAccess,
  ...servicesAccess,
  ...vpnAccess,
  ...helpAccess,
}

// URL pattern: /<tier 0>/<tier 1>/<tier 2>/<create|edit>/<id>. See
// The full tree is still to be designed.
export const buildRoutes = (multi: boolean, plugin = false): RouteRecordRaw[] => [
  {
    path: '/',
    component: AppShellLayout,
    children: withAccess(access, [
      { path: '', redirect: { name: 'Dashboard' } },
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/features/dashboard/views/DashboardView.vue'),
        meta: { titleKey: 'dashboard.title' },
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
      ...helpRoutes,
    ]),
  },
  // Outside the shell: the login page has no navigation. The session guard
  // (features/login/guard.ts) leads here. Plugin mode only: otherwise the app
  // has no login session.
  ...(plugin
    ? [
        {
          path: '/login',
          name: 'Login',
          component: () => import('@/features/login/views/LoginView.vue'),
          meta: { titleKey: 'login.title' as const },
        },
      ]
    : []),
  { path: '/:pathMatch(.*)*', redirect: { name: 'Dashboard' } },
]

export const routes = buildRoutes(multiMode, pluginMode)

const router = createRouter({
  // Routes stay at the root even when the build's files are not (`pnpm build:plugin`
  // serves them from /10sense/), so this is not import.meta.env.BASE_URL.
  history: createWebHistory('/'),
  routes,
})
if (multiMode) installInstanceGuard(router)
if (pluginMode) installSessionGuard(router)
installLeaveGuard(router)
keepHistoryInStep(router)

export default router
