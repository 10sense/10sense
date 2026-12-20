/** URLs of the Settings section: /settings/<page>[/<tab>][/<create|edit>/<id>]. */
export const settingsPaths = {
  settings: '/settings',
  general: '/settings/general',
  generalIdentity: '/settings/general/identity',
  generalNetwork: '/settings/general/network',
  generalAppearance: '/settings/general/appearance',
  management: '/settings/management',
  managementWeb: '/settings/management/web',
  managementSsh: '/settings/management/ssh',
  managementConsole: '/settings/management/console',
  hardware: '/settings/hardware',
  hardwarePerformance: '/settings/hardware/performance',
  hardwareStorage: '/settings/hardware/storage',
  hardwareTunables: '/settings/hardware/tunables',
  logging: '/settings/logging',
  loggingLocal: '/settings/logging/local',
  loggingRemote: '/settings/logging/remote',
  loggingStatistics: '/settings/logging/statistics',
  highAvailability: '/settings/high-availability',
  highAvailabilityStatus: '/settings/high-availability/status',
  highAvailabilityConfiguration: '/settings/high-availability/configuration',
  users: '/settings/users',
  usersUsers: '/settings/users/users',
  usersGroups: '/settings/users/groups',
  usersPrivileges: '/settings/users/privileges',
  authentication: '/settings/authentication',
  authenticationServers: '/settings/authentication/servers',
  authenticationPolicy: '/settings/authentication/policy',
  authenticationTester: '/settings/authentication/tester',
  certificates: '/settings/certificates',
  certificatesAuthorities: '/settings/certificates/authorities',
  certificatesCertificates: '/settings/certificates/certificates',
  certificatesRevocation: '/settings/certificates/revocation',
  certificatesTrustStore: '/settings/certificates/trust-store',
  updates: '/settings/updates',
  updatesStatus: '/settings/updates/status',
  /** The drawer of what the last check found to install. */
  updatesStatusUpdate: '/settings/updates/status/update',
  updatesPlugins: '/settings/updates/plugins',
  updatesPackages: '/settings/updates/packages',
  updatesAudit: '/settings/updates/audit',
  updatesSettings: '/settings/updates/settings',
  backup: '/settings/backup',
  backupBackups: '/settings/backup/backups',
  backupHistory: '/settings/backup/history',
  backupSnapshots: '/settings/backup/snapshots',
  scheduledTasks: '/settings/scheduled-tasks',
  activity: '/settings/activity',
  activityProcesses: '/settings/activity/processes',
  activityStatistics: '/settings/activity/statistics',
  crashReports: '/settings/crash-reports',
} as const

/** The query parameter that has the Status page of Updates run an update check once. */
export const CHECK_QUERY = 'check'

/**
 * The Status page of Updates, which runs an update check when it is opened
 * this way (the top bar's notification), as upstream's `#checkupdate`.
 */
export const checkUpdatesPath = {
  path: settingsPaths.updatesStatus,
  query: { [CHECK_QUERY]: '1' },
}

/**
 * URL of a record's drawer over its list. Not every id is a UUID (package and
 * file names, for example), so it is encoded into one path segment.
 */
export const editPath = (list: string, id: string) => `${list}/edit/${encodeURIComponent(id)}`
