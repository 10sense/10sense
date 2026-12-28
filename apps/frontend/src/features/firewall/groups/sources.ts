import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** Interface groups: registers the interfaces and reloads the rules. */
export const groupsSource: Source = {
  id: 'apply:groups',
  applied: 'firewall.groups.apply.applied',
  run: () =>
    postJson('/firewall/group/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
