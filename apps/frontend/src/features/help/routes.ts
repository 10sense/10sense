import type { RouteRecordRaw } from 'vue-router'
import { helpPaths } from './paths'

const section = () => import('./components/HelpSectionNav.vue')

export const helpRoutes: RouteRecordRaw[] = [
  { path: helpPaths.section, redirect: helpPaths.license },
  {
    path: helpPaths.license,
    components: { section, default: () => import('./views/LicenseView.vue') },
    meta: { titleKey: 'help.license.title' },
  },
]
