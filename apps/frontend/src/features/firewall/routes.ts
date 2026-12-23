import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteLocationNormalized, RouteRecordRaw } from 'vue-router'
import { framePerPage } from '@/features/app/composables/pageFrame'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { FirewallPageId } from './pages'
import { statisticsSections } from './diagnostics/statistics'
import { migrationKinds } from './migration/migration'
import { useMigrationStore } from './migration/stores/migration'
import { firewallPaths, migrationPath, scheduleRangesPath, statisticsPath } from './paths'
import { settingsTabs } from './settings/fields'

type LazyComponent = () => Promise<RouteComponent>

const section = () => import('./components/FirewallSectionNav.vue')
const filterRule = () => import('./rules/components/FilterRuleDetail.vue')
const sessions = () => import('./diagnostics/views/SessionsView.vue')
const statistics = () => import('./diagnostics/views/StatisticsView.vue')
const migration = () => import('./migration/views/MigrationView.vue')
const settings = () => import('./settings/views/SettingsView.vue')
const schedules = () => import('./schedules/views/SchedulesView.vue')
const scheduleRange = () => import('./schedules/components/RangeDetail.vue')

interface TabRoutes {
  path: string
  /** Title of the browser tab. */
  titleKey: ParseKeys
  view: LazyComponent
  /** The drawer on `<path>/create`. */
  create?: LazyComponent
  /** The drawer on `<path>/edit/:id`. */
  edit?: LazyComponent
  /** One drawer for both. */
  detail?: LazyComponent
}

/**
 * The records of one tab, under its page's route (`pageRoutes`): the tab
 * itself and its drawers (detail). A tab and its drawers share the tab's
 * component, so opening the drawer doesn't remount the list.
 */
function tabRoutes({
  path,
  titleKey,
  view,
  detail,
  create = detail,
  edit = detail,
}: TabRoutes): RouteRecordRaw[] {
  const meta = { titleKey }
  const records: RouteRecordRaw[] = [{ path, component: view, meta }]
  if (create) {
    records.push({ path: `${path}/create`, components: { default: view, detail: create }, meta })
  }
  if (edit) {
    records.push({
      path: `${path}/edit/:id`,
      components: { default: view, detail: edit },
      props: { detail: true },
      meta,
    })
  }
  return records
}

/**
 * A page of tabs: its frame (`FirewallFrame`, the title and tabs) is the
 * route and stays mounted from tab to tab; the tabs (`tabRoutes`) are its
 * children. `first` is where the page itself goes: the page itself, on a page
 * without tabs; a function picks the tab when the page is opened.
 */
function pageRoutes(
  path: string,
  page: FirewallPageId,
  first: string | (() => string),
  children: RouteRecordRaw[]
): RouteRecordRaw {
  return {
    path,
    components: {
      section,
      default: framePerPage(() => import('./components/FirewallFrame.vue'), { page }),
    },
    meta: { page: pageKey('firewall', page) },
    ...(first !== path && { redirect: first }),
    children,
  }
}

export const firewallRoutes: RouteRecordRaw[] = [
  { path: 'firewall', redirect: firewallPaths.aliases },
  // One view for both tabs, each its kind. The page opens on the first with
  // legacy rules left, as upstream's.
  pageRoutes(
    firewallPaths.migration,
    'migration',
    () => migrationPath(useMigrationStore().pending[0] ?? 'rules'),
    migrationKinds.map((kind) => ({
      path: migrationPath(kind),
      component: migration,
      props: { kind },
      meta: { titleKey: `firewall.migration.document_titles.${kind}` as const },
    }))
  ),
  pageRoutes(firewallPaths.aliases, 'aliases', firewallPaths.aliasesList, [
    ...tabRoutes({
      path: firewallPaths.aliasesList,
      titleKey: 'firewall.aliases.document_titles.aliases',
      view: () => import('./aliases/views/AliasesView.vue'),
      detail: () => import('./aliases/components/AliasDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.aliasesGeoip,
      titleKey: 'firewall.aliases.document_titles.geoip',
      view: () => import('./aliases/views/GeoipView.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.aliasesActions,
      titleKey: 'firewall.aliases.document_titles.actions',
      view: () => import('./aliases/views/ActionsView.vue'),
    }),
  ]),
  pageRoutes(firewallPaths.categories, 'categories', firewallPaths.categories, [
    ...tabRoutes({
      path: firewallPaths.categories,
      titleKey: 'firewall.categories.document_title',
      view: () => import('./categories/views/CategoriesView.vue'),
      detail: () => import('./categories/components/CategoryDetail.vue'),
    }),
  ]),
  pageRoutes(firewallPaths.groups, 'groups', firewallPaths.groups, [
    ...tabRoutes({
      path: firewallPaths.groups,
      titleKey: 'firewall.groups.document_title',
      view: () => import('./groups/views/GroupsView.vue'),
      detail: () => import('./groups/components/GroupDetail.vue'),
    }),
  ]),
  pageRoutes(firewallPaths.nat, 'nat', firewallPaths.natSourceNat, [
    ...tabRoutes({
      path: firewallPaths.natSourceNat,
      titleKey: 'firewall.nat.document_titles.source_nat',
      view: () => import('./nat/views/SourceNatView.vue'),
      detail: () => import('./nat/components/SourceNatDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.natDNat,
      titleKey: 'firewall.nat.document_titles.d_nat',
      view: () => import('./nat/views/DNatView.vue'),
      detail: () => import('./nat/components/DNatDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.natOneToOne,
      titleKey: 'firewall.nat.document_titles.one_to_one',
      view: () => import('./nat/views/OneToOneView.vue'),
      detail: () => import('./nat/components/OneToOneDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.natNpt,
      titleKey: 'firewall.nat.document_titles.npt',
      view: () => import('./nat/views/NptView.vue'),
      detail: () => import('./nat/components/NptDetail.vue'),
    }),
  ]),
  pageRoutes(firewallPaths.rules, 'rules', firewallPaths.rulesAll, [
    ...tabRoutes({
      path: firewallPaths.rulesView,
      titleKey: 'firewall.rules.document_title',
      view: () => import('./rules/views/RulesView.vue'),
      detail: filterRule,
    }),
  ]),
  pageRoutes(firewallPaths.shaper, 'shaper', firewallPaths.shaperPipes, [
    ...tabRoutes({
      path: firewallPaths.shaperPipes,
      titleKey: 'firewall.shaper.document_titles.pipes',
      view: () => import('./shaper/views/PipesView.vue'),
      detail: () => import('./shaper/components/PipeDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.shaperQueues,
      titleKey: 'firewall.shaper.document_titles.queues',
      view: () => import('./shaper/views/QueuesView.vue'),
      detail: () => import('./shaper/components/QueueDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.shaperRules,
      titleKey: 'firewall.shaper.document_titles.rules',
      view: () => import('./shaper/views/ShaperRulesView.vue'),
      detail: () => import('./shaper/components/ShaperRuleDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.shaperStatus,
      titleKey: 'firewall.shaper.document_titles.status',
      view: () => import('./shaper/views/StatusView.vue'),
    }),
  ]),
  pageRoutes(firewallPaths.logFiles, 'logFiles', firewallPaths.logFilesLive, [
    ...tabRoutes({
      path: firewallPaths.logFilesGeneral,
      titleKey: 'firewall.log_files.document_titles.general',
      view: () => import('./logFiles/views/GeneralView.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.logFilesLive,
      titleKey: 'firewall.log_files.document_titles.live',
      view: () => import('./logFiles/views/LiveView.vue'),
      // An entry is read, not edited: the drawer is on `/edit/:id` as Reporting's are.
      edit: () => import('./logFiles/components/LogEntryDetail.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.logFilesOverview,
      titleKey: 'firewall.log_files.document_titles.overview',
      view: () => import('./logFiles/views/OverviewView.vue'),
    }),
    ...tabRoutes({
      path: firewallPaths.logFilesPlain,
      titleKey: 'firewall.log_files.document_titles.plain',
      view: () => import('./logFiles/views/PlainView.vue'),
    }),
  ]),
  // Until OPNsense 27.1 three legacy pages, which were tabs here.
  { path: `${firewallPaths.settings}/schedules/:rest(.*)*`, redirect: firewallPaths.schedules },
  {
    path: `${firewallPaths.settings}/:tab(normalization|advanced)/:rest(.*)*`,
    redirect: firewallPaths.settingsFilter,
  },
  // One view for the four tabs, each its settings.
  pageRoutes(
    firewallPaths.settings,
    'settings',
    firewallPaths.settingsFilter,
    settingsTabs.map((tab) => ({
      path: `${firewallPaths.settings}/${tab}`,
      component: settings,
      props: { tab },
      meta: { titleKey: `firewall.settings.document_titles.${tab}` as const },
    }))
  ),
  pageRoutes(firewallPaths.schedules, 'schedules', firewallPaths.schedules, [
    ...tabRoutes({
      path: firewallPaths.schedules,
      titleKey: 'firewall.schedules.document_title',
      view: schedules,
      detail: () => import('./schedules/components/ScheduleDetail.vue'),
    }),
    // A schedule's time ranges, in the same list: their drawer takes the schedule too.
    ...['create', 'edit/:id'].map(
      (path): RouteRecordRaw => ({
        path: `${scheduleRangesPath(':schedule')}/${path}`,
        components: { default: schedules, detail: scheduleRange },
        props: { detail: true },
        meta: { titleKey: 'firewall.schedules.document_title' },
      })
    ),
  ]),
  pageRoutes(
    firewallPaths.diagnosticsAliases,
    'diagnosticsAliases',
    firewallPaths.diagnosticsAliases,
    [
      ...tabRoutes({
        path: firewallPaths.diagnosticsAliases,
        titleKey: 'firewall.diagnostics.aliases.document_title',
        view: () => import('./diagnostics/views/AliasTablesView.vue'),
      }),
    ]
  ),
  pageRoutes(
    firewallPaths.diagnosticsStates,
    'diagnosticsStates',
    firewallPaths.diagnosticsStatesList,
    [
      ...tabRoutes({
        path: firewallPaths.diagnosticsStatesList,
        titleKey: 'firewall.diagnostics.states.document_titles.states',
        view: () => import('./diagnostics/views/StatesView.vue'),
      }),
      ...tabRoutes({
        path: firewallPaths.diagnosticsStatesActions,
        titleKey: 'firewall.diagnostics.states.document_titles.actions',
        view: () => import('./diagnostics/views/StateActionsView.vue'),
      }),
    ]
  ),
  pageRoutes(
    firewallPaths.diagnosticsSessions,
    'diagnosticsSessions',
    firewallPaths.diagnosticsSessions,
    [
      ...tabRoutes({
        path: firewallPaths.diagnosticsSessions,
        titleKey: 'firewall.diagnostics.sessions.document_title',
        view: sessions,
        // A session is read, not edited: the drawer is on `/edit/:id` as Live view's are.
        edit: () => import('./diagnostics/components/SessionDetail.vue'),
      }),
      // Its rule, in Rules' drawer over the list: it closes back to the
      // session's, with the list's query.
      {
        path: `${firewallPaths.diagnosticsSessions}/edit/:id/rule/:rule`,
        components: { default: sessions, detail: filterRule },
        props: {
          detail: (route: RouteLocationNormalized) => ({
            id: route.params.rule,
            closeTo: route.fullPath.replace(/\/rule\/[^/?#]+/, ''),
          }),
        },
        meta: { titleKey: 'firewall.diagnostics.sessions.document_title' },
      },
    ]
  ),
  // One view for the five tabs, each its section.
  pageRoutes(
    firewallPaths.diagnosticsStatistics,
    'diagnosticsStatistics',
    statisticsPath('info'),
    statisticsSections.map((section) => ({
      path: statisticsPath(section),
      component: statistics,
      props: { section },
      meta: { titleKey: `firewall.diagnostics.statistics.document_titles.${section}` as const },
    }))
  ),
]
