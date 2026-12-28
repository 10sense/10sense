import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { StatusResultSchema } from '@shared/zod/common.dto'

/**
 * Upstream answers with configd's output, "OK" followed by blank lines, where
 * other services say "ok"; anything else is why it failed, e.g. "template error".
 */
export function normalized(response: unknown) {
  const status = StatusResultSchema.parse(response).status.trim()
  return { status: status.toLowerCase() === 'ok' ? 'ok' : status }
}

/** Suricata's rules: installs them again and reloads them, without a restart. */
export const idsSource: Source = {
  id: 'apply:ids',
  applied: 'services.intrusion_detection.applied',
  run: async () =>
    normalized(
      await postJson('/ids/service/reload_rules', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
    ),
}
