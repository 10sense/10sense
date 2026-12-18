import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordRaw } from 'vue-router'
import { framePerPage, withActions } from '@/features/app/composables/pageFrame'
import { pageKey } from '@/features/app/reconfigure/registry'
import type { SettingsPageId } from './pages'
import { settingsPaths } from './paths'

type LazyComponent = () => Promise<RouteComponent>

const section = () => import('./components/SettingsSectionNav.vue')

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
  /** Drawers that show no record, by their full path. */
  drawers?: Record<string, LazyComponent>
  /** Under a page's route (`pageRoutes`), which has the section's navigation. */
  child?: boolean
}

/**
 * The records of one tab: the tab itself and its drawers. Every record names
 * all of its shell regions, and the drawer records share the tab's, so opening
 * a drawer doesn't remount the list or the panels.
 */
function tabRoutes({
  path,
  titleKey,
  view,
  detail,
  create = detail,
  edit = detail,
  drawers = {},
  child = false,
}: TabRoutes): RouteRecordRaw[] {
  const components: Record<string, LazyComponent> = child
    ? { default: view }
    : { section, default: view }
  const meta = { titleKey }
  const records: RouteRecordRaw[] = [{ path, components, meta }]
  if (create) {
    records.push({ path: `${path}/create`, components: { ...components, detail: create }, meta })
  }
  if (edit) {
    records.push({
      path: `${path}/edit/:id`,
      components: { ...components, detail: edit },
      props: { detail: true },
      meta,
    })
  }
  for (const [drawerPath, drawer] of Object.entries(drawers)) {
    records.push({ path: drawerPath, components: { ...components, detail: drawer }, meta })
  }
  return records
}

/**
 * A page of tabs whose frame (`SettingsFrame`) stays mounted from tab to tab:
 * the frame is the route, the tabs (`tabRoutes` with `child`, at their own
 * paths) its children. `first` is where the page itself goes: the page
 * itself, on a page of one tab.
 */
function pageRoutes(
  path: string,
  page: SettingsPageId,
  first: string,
  children: RouteRecordRaw[]
): RouteRecordRaw {
  return {
    path,
    components: {
      section,
      default: framePerPage(() => import('./components/SettingsFrame.vue'), { page }),
    },
    meta: { page: pageKey('settings', page) },
    ...(first !== path && { redirect: first }),
    children,
  }
}

export const settingsRoutes: RouteRecordRaw[] = [
  { path: settingsPaths.settings, redirect: settingsPaths.general },
  // General
  pageRoutes(settingsPaths.general, 'general', settingsPaths.generalIdentity, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.generalIdentity,
      titleKey: 'settings.general.document_titles.identity',
      view: () => import('./views/general/IdentityView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.generalNetwork,
      titleKey: 'settings.general.document_titles.network',
      view: () => import('./views/general/NetworkView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.generalAppearance,
      titleKey: 'settings.general.document_titles.appearance',
      view: () => import('./views/general/AppearanceView.vue'),
    }),
  ]),
  // Management access
  pageRoutes(settingsPaths.management, 'management', settingsPaths.managementWeb, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.managementWeb,
      titleKey: 'settings.management.document_titles.web',
      view: () => import('./views/management/WebGuiView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.managementSsh,
      titleKey: 'settings.management.document_titles.ssh',
      view: () => import('./views/management/SshView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.managementConsole,
      titleKey: 'settings.management.document_titles.console',
      view: () => import('./views/management/ConsoleView.vue'),
    }),
  ]),
  // Hardware
  pageRoutes(settingsPaths.hardware, 'hardware', settingsPaths.hardwarePerformance, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.hardwarePerformance,
      titleKey: 'settings.hardware.document_titles.performance',
      view: () => import('./views/hardware/PerformanceView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.hardwareStorage,
      titleKey: 'settings.hardware.document_titles.storage',
      view: () => import('./views/hardware/StorageView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.hardwareTunables,
      titleKey: 'settings.hardware.document_titles.tunables',
      view: () => import('./tunables/views/TunablesView.vue'),
      detail: () => import('./tunables/components/TunableDetail.vue'),
    }),
  ]),
  // Logging
  pageRoutes(settingsPaths.logging, 'logging', settingsPaths.loggingLocal, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.loggingLocal,
      titleKey: 'settings.logging.document_titles.local',
      view: () => import('./logging/views/LocalView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.loggingRemote,
      titleKey: 'settings.logging.document_titles.remote',
      view: () => import('./logging/views/RemoteView.vue'),
      detail: () => import('./logging/components/DestinationDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.loggingStatistics,
      titleKey: 'settings.logging.document_titles.statistics',
      view: () => import('./logging/views/StatisticsView.vue'),
      edit: () => import('./logging/components/StatisticsDetail.vue'),
    }),
  ]),
  // High availability
  pageRoutes(
    settingsPaths.highAvailability,
    'high-availability',
    settingsPaths.highAvailabilityStatus,
    [
      ...withActions(
        () => import('./components/high-availability/StatusActions.vue'),
        tabRoutes({
          child: true,
          path: settingsPaths.highAvailabilityStatus,
          titleKey: 'settings.high_availability.document_titles.status',
          view: () => import('./views/high-availability/StatusView.vue'),
          edit: () => import('./components/high-availability/ServiceDetail.vue'),
        })
      ),
      ...tabRoutes({
        child: true,
        path: settingsPaths.highAvailabilityConfiguration,
        titleKey: 'settings.high_availability.document_titles.configuration',
        view: () => import('./views/high-availability/ConfigurationView.vue'),
      }),
    ]
  ),
  // Users
  pageRoutes(settingsPaths.users, 'users', settingsPaths.usersUsers, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.usersUsers,
      titleKey: 'settings.users.document_titles.users',
      view: () => import('./users/views/UsersView.vue'),
      detail: () => import('./users/components/UserDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.usersGroups,
      titleKey: 'settings.users.document_titles.groups',
      view: () => import('./users/views/GroupsView.vue'),
      detail: () => import('./users/components/GroupDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.usersPrivileges,
      titleKey: 'settings.users.document_titles.privileges',
      view: () => import('./users/views/PrivilegesView.vue'),
      edit: () => import('./users/components/PrivilegeDetail.vue'),
    }),
  ]),
  // Authentication
  pageRoutes(settingsPaths.authentication, 'authentication', settingsPaths.authenticationServers, [
    ...withActions(
      () => import('./components/authentication/ServersActions.vue'),
      tabRoutes({
        child: true,
        path: settingsPaths.authenticationServers,
        titleKey: 'settings.authentication.document_titles.servers',
        view: () => import('./views/authentication/ServersView.vue'),
        create: () => import('./components/authentication/ServerCreate.vue'),
      })
    ),
    ...tabRoutes({
      child: true,
      path: settingsPaths.authenticationPolicy,
      titleKey: 'settings.authentication.document_titles.policy',
      view: () => import('./views/authentication/PolicyView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.authenticationTester,
      titleKey: 'settings.authentication.document_titles.tester',
      view: () => import('./views/authentication/TesterView.vue'),
    }),
  ]),
  // Certificates
  pageRoutes(settingsPaths.certificates, 'certificates', settingsPaths.certificatesAuthorities, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.certificatesAuthorities,
      titleKey: 'settings.certificates.document_titles.authorities',
      view: () => import('./certificates/views/AuthoritiesView.vue'),
      create: () => import('./certificates/components/AuthorityCreate.vue'),
      edit: () => import('./certificates/components/AuthorityDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.certificatesCertificates,
      titleKey: 'settings.certificates.document_titles.certificates',
      view: () => import('./certificates/views/CertificatesView.vue'),
      create: () => import('./certificates/components/CertificateCreate.vue'),
      edit: () => import('./certificates/components/CertificateDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.certificatesRevocation,
      titleKey: 'settings.certificates.document_titles.revocation',
      view: () => import('./certificates/views/RevocationView.vue'),
      edit: () => import('./certificates/components/RevocationDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.certificatesTrustStore,
      titleKey: 'settings.certificates.document_titles.trust_store',
      view: () => import('./certificates/views/TrustStoreView.vue'),
    }),
  ]),
  // Updates
  pageRoutes(settingsPaths.updates, 'updates', settingsPaths.updatesStatus, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.updatesStatus,
      titleKey: 'settings.updates.document_titles.status',
      view: () => import('./views/updates/StatusView.vue'),
      edit: () => import('./components/updates/ReleaseDetail.vue'),
      drawers: {
        [settingsPaths.updatesStatusUpdate]: () => import('./components/updates/UpdateDetail.vue'),
      },
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.updatesPlugins,
      titleKey: 'settings.updates.document_titles.plugins',
      view: () => import('./views/updates/PluginsView.vue'),
      edit: () => import('./components/updates/PluginDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.updatesPackages,
      titleKey: 'settings.updates.document_titles.packages',
      view: () => import('./views/updates/PackagesView.vue'),
      edit: () => import('./components/updates/PackageDetail.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.updatesAudit,
      titleKey: 'settings.updates.document_titles.audit',
      view: () => import('./views/updates/AuditView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.updatesSettings,
      titleKey: 'settings.updates.document_titles.settings',
      view: () => import('./views/updates/SettingsView.vue'),
    }),
  ]),
  // Backup & recovery
  pageRoutes(settingsPaths.backup, 'backup', settingsPaths.backupBackups, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.backupBackups,
      titleKey: 'settings.backup.document_titles.backups',
      view: () => import('./views/backup/BackupsView.vue'),
    }),
    ...tabRoutes({
      child: true,
      path: settingsPaths.backupHistory,
      titleKey: 'settings.backup.document_titles.history',
      view: () => import('./views/backup/HistoryView.vue'),
      edit: () => import('./components/backup/BackupDetail.vue'),
    }),
    ...withActions(
      () => import('./components/backup/SnapshotsActions.vue'),
      tabRoutes({
        child: true,
        path: settingsPaths.backupSnapshots,
        titleKey: 'settings.backup.document_titles.snapshots',
        view: () => import('./views/backup/SnapshotsView.vue'),
        detail: () => import('./components/backup/SnapshotDetail.vue'),
      })
    ),
  ]),
  // Scheduled tasks
  pageRoutes(settingsPaths.scheduledTasks, 'scheduled-tasks', settingsPaths.scheduledTasks, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.scheduledTasks,
      titleKey: 'settings.scheduled_tasks.title',
      view: () => import('./scheduled-tasks/views/ScheduledTasksView.vue'),
      detail: () => import('./scheduled-tasks/components/JobDetail.vue'),
    }),
  ]),
  // Activity
  pageRoutes(settingsPaths.activity, 'activity', settingsPaths.activityProcesses, [
    ...withActions(
      () => import('./components/activity/ProcessesActions.vue'),
      tabRoutes({
        child: true,
        path: settingsPaths.activityProcesses,
        titleKey: 'settings.activity.document_titles.processes',
        view: () => import('./views/activity/ProcessesView.vue'),
        edit: () => import('./components/activity/ThreadDetail.vue'),
      })
    ),
    ...withActions(
      () => import('./components/activity/StatisticsActions.vue'),
      tabRoutes({
        child: true,
        path: settingsPaths.activityStatistics,
        titleKey: 'settings.activity.document_titles.statistics',
        view: () => import('./views/activity/StatisticsView.vue'),
        edit: () => import('./components/activity/MemoryTypeDetail.vue'),
      })
    ),
  ]),
  // Crash reports
  pageRoutes(settingsPaths.crashReports, 'crash-reports', settingsPaths.crashReports, [
    ...tabRoutes({
      child: true,
      path: settingsPaths.crashReports,
      titleKey: 'settings.crash_reports.title',
      view: () => import('./views/crash-reports/CrashReportsView.vue'),
    }),
  ]),
]
