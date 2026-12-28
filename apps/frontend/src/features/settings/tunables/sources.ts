import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The tunables. */
export const tunablesSource: Source = {
  id: 'apply:tunables',
  applied: 'settings.hardware.tunables.apply.applied',
  run: () =>
    postJson('/core/tunables/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
