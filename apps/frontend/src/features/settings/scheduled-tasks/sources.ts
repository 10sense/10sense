import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The scheduled tasks: writes the crontab. */
export const jobsSource: Source = {
  id: 'apply:jobs',
  applied: 'settings.scheduled_tasks.apply.applied',
  run: () => postJson('/cron/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
