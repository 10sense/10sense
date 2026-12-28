import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { StatusResultSchema } from '@shared/zod/common.dto'

/** The settings and records of Unbound. */
export const unboundSource: Source = {
  id: 'apply:unbound',
  labelKey: 'services.unbound.pending.records',
  applied: 'services.unbound.applied',
  run: () =>
    postJson('/unbound/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}

/** The blocklists, which `dnsbl` also downloads. */
export const unboundBlocklistsSource: Source = {
  id: 'apply:unbound-dnsbl',
  labelKey: 'services.unbound.pending.blocklists',
  applied: 'services.unbound.blocklists.applied',
  async run() {
    // The answer is configd's output, e.g. "OK"; upstream shows nothing but a failure.
    const { status: output } = StatusResultSchema.parse(
      await postJson('/unbound/service/dnsbl', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
    )
    return { status: output.trim().toLowerCase() === 'failed' ? output.trim() : 'ok' }
  },
}
