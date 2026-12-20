import type { RouteRecordRaw } from 'vue-router'
import { framePerPage } from '@/features/app/composables/pageFrame'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { FirewallPageId } from './pages'
import { firewallPaths } from './paths'

const section = () => import('./components/FirewallSectionNav.vue')

const settings = {
  schedules: () => import('./settings/views/SchedulesView.vue'),
  schedule: () => import('./settings/components/ScheduleDetail.vue'),
  normalization: () => import('./settings/views/NormalizationView.vue'),
  scrubRule: () => import('./settings/components/ScrubRuleDetail.vue'),
  advanced: () => import('./settings/views/AdvancedView.vue'),
}

const frame = (page: FirewallPageId) =>
  framePerPage(() => import('./components/FirewallFrame.vue'), { page })

/**
 * A page of tabs: its frame (`FirewallFrame`, the title and tabs) is the
 * route and stays mounted from tab to tab; the tabs are its children, each
 * naming the shell's other regions (detail = the drawer). A tab and its
 * drawers share the tab's component, so opening the drawer doesn't remount
 * the list.
 */
function pageRoutes(
  path: string,
  page: FirewallPageId,
  redirect: string,
  children: RouteRecordRaw[]
): RouteRecordRaw {
  return {
    path,
    components: { section, default: frame(page) },
    meta: { page: pageKey('firewall', page) },
    redirect,
    children,
  }
}

export const firewallRoutes: RouteRecordRaw[] = [
  // The first page that is built; upstream's first is Aliases.
  { path: 'firewall', redirect: firewallPaths.settings },
  pageRoutes(firewallPaths.settings, 'settings', firewallPaths.settingsSchedules, [
    {
      path: 'schedules',
      component: settings.schedules,
      meta: { titleKey: 'firewall.settings.document_titles.schedules' },
    },
    {
      path: 'schedules/create',
      components: { default: settings.schedules, detail: settings.schedule },
      meta: { titleKey: 'firewall.settings.document_titles.schedules' },
    },
    {
      path: 'normalization',
      component: settings.normalization,
      meta: { titleKey: 'firewall.settings.document_titles.normalization' },
    },
    {
      path: 'normalization/create',
      components: { default: settings.normalization, detail: settings.scrubRule },
      meta: { titleKey: 'firewall.settings.document_titles.normalization' },
    },
    {
      path: 'advanced',
      component: settings.advanced,
      meta: { titleKey: 'firewall.settings.document_titles.advanced' },
    },
  ]),
]
