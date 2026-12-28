import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The aliases: reloads their tables. */
export const aliasesSource: Source = {
  id: 'apply:aliases',
  applied: 'firewall.aliases.apply.applied',
  run: () =>
    postJson('/firewall/alias/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}
