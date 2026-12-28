import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** Static routes: their own reconfigure, apart from the gateways'. */
export const routesSource: Source = {
  id: 'apply:routes',
  applied: 'routing.routes.apply.applied',
  run: () =>
    postJson('/routes/routes/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}

/**
 * Gateways and gateway groups. Both share it: their reconfigure actions run the
 * same backend command.
 */
export const gatewaysSource: Source = {
  id: 'apply:gateways',
  applied: 'routing.gateways.apply.applied',
  run: () =>
    postJson('/routing/settings/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
