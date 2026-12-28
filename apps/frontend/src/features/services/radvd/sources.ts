import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** Router advertisements, of every interface. */
export const radvdSource: Source = {
  id: 'apply:radvd',
  applied: 'services.router_advertisements.applied',
  run: () =>
    postJson('/radvd/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
