import type { AccessMap } from '@/features/app/access'
import { settingsPaths } from './paths'

/** Settings of a legacy page, which the plugin serves. */
const systemSettings = (page: string) => ['/api/tensense/settings/get', page]

export const settingsAccess: AccessMap = {
  [settingsPaths.general]: systemSettings('/system_general.php'),
  [settingsPaths.management]: systemSettings('/system_advanced_admin.php'),
  [settingsPaths.hardware]: systemSettings('/system_advanced_misc.php'),
  [settingsPaths.hardwareTunables]: ['/api/core/tunables/search_item'],
  [settingsPaths.logging]: ['/api/syslog/settings/get'],
  [settingsPaths.highAvailabilityStatus]: ['/api/core/hasync_status/services'],
  [settingsPaths.highAvailabilityConfiguration]: ['/api/core/hasync/get'],
  [settingsPaths.usersUsers]: ['/api/auth/user/search'],
  [settingsPaths.usersGroups]: ['/api/auth/group/search'],
  [settingsPaths.usersPrivileges]: ['/api/auth/priv/search'],
  [settingsPaths.authenticationServers]: [
    '/api/tensense/auth_servers/search',
    '/system_authservers.php',
  ],
  [settingsPaths.authenticationPolicy]: systemSettings('/system_advanced_admin.php'),
  [settingsPaths.authenticationTester]: [
    '/api/tensense/auth_tester/servers',
    '/diag_authentication.php',
  ],
  [settingsPaths.certificatesAuthorities]: ['/api/trust/ca/search'],
  [settingsPaths.certificatesCertificates]: ['/api/trust/cert/search'],
  [settingsPaths.certificatesRevocation]: ['/api/trust/crl/search', '/api/trust/ca/search'],
  [settingsPaths.certificatesTrustStore]: ['/api/trust/settings/get'],
  [settingsPaths.updates]: ['/api/core/firmware/info'],
  [settingsPaths.backupBackups]: ['/api/tensense/backup/areas', '/diag_backup.php'],
  [settingsPaths.backupHistory]: ['/api/core/backup/backups/this'],
  [settingsPaths.backupSnapshots]: ['/api/core/snapshots/search'],
  [settingsPaths.scheduledTasks]: ['/api/cron/settings/search_jobs'],
  [settingsPaths.activityProcesses]: ['/api/diagnostics/activity/get_activity'],
  [settingsPaths.activityStatistics]: ['/api/diagnostics/system/memory'],
  [settingsPaths.crashReports]: ['/api/tensense/crash_reporter/get', '/crash_reporter.php'],
}
