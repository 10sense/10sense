import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordRaw } from 'vue-router'
import { settingsPaths } from './paths'

type LazyComponent = () => Promise<RouteComponent>

const section = () => import('./components/SettingsSectionNav.vue')

interface TabRoutes {
  path: string
  /** Title of the browser tab. */
  titleKey: ParseKeys
  view: LazyComponent
  /** Filters in the shell's context panel. */
  context?: LazyComponent
  /** The drawer on `<path>/create`. */
  create?: LazyComponent
  /** The drawer on `<path>/edit/:id`. */
  edit?: LazyComponent
  /** One drawer for both. */
  detail?: LazyComponent
  /** Drawers that show no record, by their full path. */
  drawers?: Record<string, LazyComponent>
}

/**
 * Flat records for one tab: the tab itself and its drawers. Every record names
 * all of its shell regions, and the drawer records share the tab's, so opening
 * a drawer doesn't remount the list or the panels.
 */
function tabRoutes({
  path,
  titleKey,
  view,
  context,
  detail,
  create = detail,
  edit = detail,
  drawers = {},
}: TabRoutes): RouteRecordRaw[] {
  const components = { section, ...(context ? { context } : {}), default: view }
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

export const settingsRoutes: RouteRecordRaw[] = [
  { path: settingsPaths.settings, redirect: settingsPaths.general },

  // General
  { path: settingsPaths.general, redirect: settingsPaths.generalIdentity },
  ...tabRoutes({
    path: settingsPaths.generalIdentity,
    titleKey: 'settings.general.document_titles.identity',
    view: () => import('./views/general/IdentityView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.generalNetwork,
    titleKey: 'settings.general.document_titles.network',
    view: () => import('./views/general/NetworkView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.generalAppearance,
    titleKey: 'settings.general.document_titles.appearance',
    view: () => import('./views/general/AppearanceView.vue'),
  }),

  // Management access
  { path: settingsPaths.management, redirect: settingsPaths.managementWeb },
  ...tabRoutes({
    path: settingsPaths.managementWeb,
    titleKey: 'settings.management.document_titles.web',
    view: () => import('./views/management/WebGuiView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.managementSsh,
    titleKey: 'settings.management.document_titles.ssh',
    view: () => import('./views/management/SshView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.managementConsole,
    titleKey: 'settings.management.document_titles.console',
    view: () => import('./views/management/ConsoleView.vue'),
  }),

  // Hardware
  { path: settingsPaths.hardware, redirect: settingsPaths.hardwarePerformance },
  ...tabRoutes({
    path: settingsPaths.hardwarePerformance,
    titleKey: 'settings.hardware.document_titles.performance',
    view: () => import('./views/hardware/PerformanceView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.hardwareStorage,
    titleKey: 'settings.hardware.document_titles.storage',
    view: () => import('./views/hardware/StorageView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.hardwareTunables,
    titleKey: 'settings.hardware.document_titles.tunables',
    view: () => import('./tunables/views/TunablesView.vue'),
    detail: () => import('./tunables/components/TunableDetail.vue'),
  }),

  // Logging
  { path: settingsPaths.logging, redirect: settingsPaths.loggingLocal },
  ...tabRoutes({
    path: settingsPaths.loggingLocal,
    titleKey: 'settings.logging.document_titles.local',
    view: () => import('./logging/views/LocalView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.loggingRemote,
    titleKey: 'settings.logging.document_titles.remote',
    view: () => import('./logging/views/RemoteView.vue'),
    detail: () => import('./logging/components/DestinationDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.loggingStatistics,
    titleKey: 'settings.logging.document_titles.statistics',
    view: () => import('./logging/views/StatisticsView.vue'),
    edit: () => import('./logging/components/StatisticsDetail.vue'),
  }),

  // High availability
  { path: settingsPaths.highAvailability, redirect: settingsPaths.highAvailabilityStatus },
  ...tabRoutes({
    path: settingsPaths.highAvailabilityStatus,
    titleKey: 'settings.high_availability.document_titles.status',
    view: () => import('./views/high-availability/StatusView.vue'),
    edit: () => import('./components/high-availability/ServiceDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.highAvailabilityConfiguration,
    titleKey: 'settings.high_availability.document_titles.configuration',
    view: () => import('./views/high-availability/ConfigurationView.vue'),
  }),

  // Users
  { path: settingsPaths.users, redirect: settingsPaths.usersUsers },
  ...tabRoutes({
    path: settingsPaths.usersUsers,
    titleKey: 'settings.users.document_titles.users',
    view: () => import('./users/views/UsersView.vue'),
    detail: () => import('./users/components/UserDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.usersGroups,
    titleKey: 'settings.users.document_titles.groups',
    view: () => import('./users/views/GroupsView.vue'),
    detail: () => import('./users/components/GroupDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.usersPrivileges,
    titleKey: 'settings.users.document_titles.privileges',
    view: () => import('./users/views/PrivilegesView.vue'),
    context: () => import('./users/components/PrivilegesContext.vue'),
    edit: () => import('./users/components/PrivilegeDetail.vue'),
  }),

  // Authentication
  { path: settingsPaths.authentication, redirect: settingsPaths.authenticationServers },
  ...tabRoutes({
    path: settingsPaths.authenticationServers,
    titleKey: 'settings.authentication.document_titles.servers',
    view: () => import('./views/authentication/ServersView.vue'),
    create: () => import('./components/authentication/ServerCreate.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.authenticationPolicy,
    titleKey: 'settings.authentication.document_titles.policy',
    view: () => import('./views/authentication/PolicyView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.authenticationTester,
    titleKey: 'settings.authentication.document_titles.tester',
    view: () => import('./views/authentication/TesterView.vue'),
  }),

  // Certificates
  { path: settingsPaths.certificates, redirect: settingsPaths.certificatesAuthorities },
  ...tabRoutes({
    path: settingsPaths.certificatesAuthorities,
    titleKey: 'settings.certificates.document_titles.authorities',
    view: () => import('./certificates/views/AuthoritiesView.vue'),
    create: () => import('./certificates/components/AuthorityCreate.vue'),
    edit: () => import('./certificates/components/AuthorityDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.certificatesCertificates,
    titleKey: 'settings.certificates.document_titles.certificates',
    view: () => import('./certificates/views/CertificatesView.vue'),
    create: () => import('./certificates/components/CertificateCreate.vue'),
    edit: () => import('./certificates/components/CertificateDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.certificatesRevocation,
    titleKey: 'settings.certificates.document_titles.revocation',
    view: () => import('./certificates/views/RevocationView.vue'),
    edit: () => import('./certificates/components/RevocationDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.certificatesTrustStore,
    titleKey: 'settings.certificates.document_titles.trust_store',
    view: () => import('./certificates/views/TrustStoreView.vue'),
  }),

  // Updates
  { path: settingsPaths.updates, redirect: settingsPaths.updatesStatus },
  ...tabRoutes({
    path: settingsPaths.updatesStatus,
    titleKey: 'settings.updates.document_titles.status',
    view: () => import('./views/updates/StatusView.vue'),
    edit: () => import('./components/updates/ReleaseDetail.vue'),
    drawers: {
      [settingsPaths.updatesStatusUpdate]: () => import('./components/updates/UpdateDetail.vue'),
    },
  }),
  ...tabRoutes({
    path: settingsPaths.updatesPlugins,
    titleKey: 'settings.updates.document_titles.plugins',
    view: () => import('./views/updates/PluginsView.vue'),
    edit: () => import('./components/updates/PluginDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.updatesPackages,
    titleKey: 'settings.updates.document_titles.packages',
    view: () => import('./views/updates/PackagesView.vue'),
    edit: () => import('./components/updates/PackageDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.updatesAudit,
    titleKey: 'settings.updates.document_titles.audit',
    view: () => import('./views/updates/AuditView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.updatesSettings,
    titleKey: 'settings.updates.document_titles.settings',
    view: () => import('./views/updates/SettingsView.vue'),
  }),

  // Backup & recovery
  { path: settingsPaths.backup, redirect: settingsPaths.backupBackups },
  ...tabRoutes({
    path: settingsPaths.backupBackups,
    titleKey: 'settings.backup.document_titles.backups',
    view: () => import('./views/backup/BackupsView.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.backupHistory,
    titleKey: 'settings.backup.document_titles.history',
    view: () => import('./views/backup/HistoryView.vue'),
    edit: () => import('./components/backup/BackupDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.backupSnapshots,
    titleKey: 'settings.backup.document_titles.snapshots',
    view: () => import('./views/backup/SnapshotsView.vue'),
    detail: () => import('./components/backup/SnapshotDetail.vue'),
  }),

  // Scheduled tasks
  ...tabRoutes({
    path: settingsPaths.scheduledTasks,
    titleKey: 'settings.scheduled_tasks.title',
    view: () => import('./scheduled-tasks/views/ScheduledTasksView.vue'),
    detail: () => import('./scheduled-tasks/components/JobDetail.vue'),
  }),

  // Activity
  { path: settingsPaths.activity, redirect: settingsPaths.activityProcesses },
  ...tabRoutes({
    path: settingsPaths.activityProcesses,
    titleKey: 'settings.activity.document_titles.processes',
    view: () => import('./views/activity/ProcessesView.vue'),
    edit: () => import('./components/activity/ThreadDetail.vue'),
  }),
  ...tabRoutes({
    path: settingsPaths.activityStatistics,
    titleKey: 'settings.activity.document_titles.statistics',
    view: () => import('./views/activity/StatisticsView.vue'),
    edit: () => import('./components/activity/MemoryTypeDetail.vue'),
  }),

  // Crash reports
  ...tabRoutes({
    path: settingsPaths.crashReports,
    titleKey: 'settings.crash_reports.title',
    view: () => import('./views/crash-reports/CrashReportsView.vue'),
  }),
]
