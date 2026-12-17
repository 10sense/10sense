import { mdiAlert, mdiAlertCircle, mdiCheckCircle, mdiInformation } from '@mdi/js'
import type { StatusLevel } from '@shared/zod/core/system-status.dto'

/** How each level of a system status message looks and is named. */
export const STATUS_LEVELS = {
  ERROR: { color: 'error', icon: mdiAlertCircle, label: 'app.system_status.levels.error' },
  WARNING: { color: 'warning', icon: mdiAlert, label: 'app.system_status.levels.warning' },
  NOTICE: { color: 'info', icon: mdiInformation, label: 'app.system_status.levels.notice' },
  OK: { color: 'grey', icon: mdiCheckCircle, label: 'app.system_status.levels.ok' },
} as const satisfies Record<StatusLevel, object>
