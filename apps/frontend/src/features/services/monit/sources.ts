import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The settings and every list of Monit. */
export const monitSource: Source = {
  id: 'apply:monit',
  applied: 'services.monit.applied',
  run: () =>
    postJson('/monit/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
