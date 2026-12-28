import type { ParseKeys } from 'i18next'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { settingsPaths } from './paths'
import { syslogSource } from './logging/sources'
import { jobsSource } from './scheduled-tasks/sources'
import { tunablesSource } from './tunables/sources'

export interface SettingsPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey?: ParseKeys
  /** What a page applies: see `Source`. A page without any applies on save. */
  sources?: readonly Source[]
  tabs: { labelKey: ParseKeys; to: string }[]
  /** Where a page without tabs is. */
  to?: string
}

/** The pages of the section and their tabs. Pages without tabs have an empty list. */
export const settingsPages = {
  general: {
    titleKey: 'settings.general.title',
    viewsKey: 'settings.general.views',
    tabs: [
      { labelKey: 'settings.general.tabs.identity', to: settingsPaths.generalIdentity },
      { labelKey: 'settings.general.tabs.network', to: settingsPaths.generalNetwork },
      { labelKey: 'settings.general.tabs.appearance', to: settingsPaths.generalAppearance },
    ],
  },
  management: {
    titleKey: 'settings.management.title',
    viewsKey: 'settings.management.views',
    tabs: [
      { labelKey: 'settings.management.tabs.web', to: settingsPaths.managementWeb },
      { labelKey: 'settings.management.tabs.ssh', to: settingsPaths.managementSsh },
      { labelKey: 'settings.management.tabs.console', to: settingsPaths.managementConsole },
    ],
  },
  hardware: {
    titleKey: 'settings.hardware.title',
    sources: [tunablesSource],
    viewsKey: 'settings.hardware.views',
    tabs: [
      { labelKey: 'settings.hardware.tabs.performance', to: settingsPaths.hardwarePerformance },
      { labelKey: 'settings.hardware.tabs.storage', to: settingsPaths.hardwareStorage },
      { labelKey: 'settings.hardware.tabs.tunables', to: settingsPaths.hardwareTunables },
    ],
  },
  logging: {
    titleKey: 'settings.logging.title',
    sources: [syslogSource],
    viewsKey: 'settings.logging.views',
    tabs: [
      { labelKey: 'settings.logging.tabs.local', to: settingsPaths.loggingLocal },
      { labelKey: 'settings.logging.tabs.remote', to: settingsPaths.loggingRemote },
      { labelKey: 'settings.logging.tabs.statistics', to: settingsPaths.loggingStatistics },
    ],
  },
  'high-availability': {
    titleKey: 'settings.high_availability.title',
    viewsKey: 'settings.high_availability.views',
    tabs: [
      {
        labelKey: 'settings.high_availability.tabs.status',
        to: settingsPaths.highAvailabilityStatus,
      },
      {
        labelKey: 'settings.high_availability.tabs.configuration',
        to: settingsPaths.highAvailabilityConfiguration,
      },
    ],
  },
  users: {
    titleKey: 'settings.users.title',
    viewsKey: 'settings.users.views',
    tabs: [
      { labelKey: 'settings.users.tabs.users', to: settingsPaths.usersUsers },
      { labelKey: 'settings.users.tabs.groups', to: settingsPaths.usersGroups },
      { labelKey: 'settings.users.tabs.privileges', to: settingsPaths.usersPrivileges },
    ],
  },
  authentication: {
    titleKey: 'settings.authentication.title',
    viewsKey: 'settings.authentication.views',
    tabs: [
      { labelKey: 'settings.authentication.tabs.servers', to: settingsPaths.authenticationServers },
      { labelKey: 'settings.authentication.tabs.policy', to: settingsPaths.authenticationPolicy },
      { labelKey: 'settings.authentication.tabs.tester', to: settingsPaths.authenticationTester },
    ],
  },
  certificates: {
    titleKey: 'settings.certificates.title',
    viewsKey: 'settings.certificates.views',
    tabs: [
      {
        labelKey: 'settings.certificates.tabs.authorities',
        to: settingsPaths.certificatesAuthorities,
      },
      {
        labelKey: 'settings.certificates.tabs.certificates',
        to: settingsPaths.certificatesCertificates,
      },
      {
        labelKey: 'settings.certificates.tabs.revocation',
        to: settingsPaths.certificatesRevocation,
      },
      {
        labelKey: 'settings.certificates.tabs.trust_store',
        to: settingsPaths.certificatesTrustStore,
      },
    ],
  },
  updates: {
    titleKey: 'settings.updates.title',
    viewsKey: 'settings.updates.views',
    tabs: [
      { labelKey: 'settings.updates.tabs.status', to: settingsPaths.updatesStatus },
      { labelKey: 'settings.updates.tabs.plugins', to: settingsPaths.updatesPlugins },
      { labelKey: 'settings.updates.tabs.packages', to: settingsPaths.updatesPackages },
      { labelKey: 'settings.updates.tabs.audit', to: settingsPaths.updatesAudit },
      { labelKey: 'settings.updates.tabs.settings', to: settingsPaths.updatesSettings },
    ],
  },
  backup: {
    titleKey: 'settings.backup.title',
    viewsKey: 'settings.backup.views',
    tabs: [
      { labelKey: 'settings.backup.tabs.backups', to: settingsPaths.backupBackups },
      { labelKey: 'settings.backup.tabs.history', to: settingsPaths.backupHistory },
      { labelKey: 'settings.backup.tabs.snapshots', to: settingsPaths.backupSnapshots },
    ],
  },
  'scheduled-tasks': {
    titleKey: 'settings.scheduled_tasks.title',
    sources: [jobsSource],
    tabs: [],
    to: settingsPaths.scheduledTasks,
  },
  activity: {
    titleKey: 'settings.activity.title',
    viewsKey: 'settings.activity.views',
    tabs: [
      { labelKey: 'settings.activity.tabs.processes', to: settingsPaths.activityProcesses },
      { labelKey: 'settings.activity.tabs.statistics', to: settingsPaths.activityStatistics },
    ],
  },
  'crash-reports': { titleKey: 'settings.crash_reports.title', tabs: [] },
} satisfies Record<string, SettingsPageDef>

export type SettingsPageId = keyof typeof settingsPages
