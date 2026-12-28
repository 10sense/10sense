import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The last reconfigure, which never rejects here. */
let last: Promise<unknown> = Promise.resolve()
/**
 * Posts the reconfigure after any that still runs, as that can miss what was
 * just saved. `onStart` runs when its own request starts. Local and Remote are
 * applied by the same one.
 */
export function reconfigureSyslog(onStart?: () => void): Promise<unknown> {
  const call = last.then(() => {
    onStart?.()
    return postJson('/syslog/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
  })
  last = call.catch(() => undefined)
  return call
}

/** The remote destinations of the logs. */
export const syslogSource: Source = {
  id: 'apply:syslog',
  applied: 'settings.logging.remote.notify.applied',
  run: () => reconfigureSyslog(),
}
