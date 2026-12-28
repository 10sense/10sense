import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The traffic shaper: reloads it and ipfw. */
export const shaperSource: Source = {
  id: 'apply:shaper',
  applied: 'firewall.shaper.applied',
  run: () =>
    postJson('/trafficshaper/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
