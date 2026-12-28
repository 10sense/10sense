import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The zones of the captive portal. */
export const captivePortalSource: Source = {
  id: 'apply:captive-portal',
  applied: 'services.captive_portal.applied',
  run: () =>
    postJson('/captiveportal/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
