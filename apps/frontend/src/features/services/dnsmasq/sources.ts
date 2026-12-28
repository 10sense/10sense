import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The settings and every list of Dnsmasq. */
export const dnsmasqSource: Source = {
  id: 'apply:dnsmasq',
  applied: 'services.dnsmasq.applied',
  run: () =>
    postJson('/dnsmasq/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
