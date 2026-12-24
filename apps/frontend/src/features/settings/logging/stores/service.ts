import { defineStore } from 'pinia'
import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { actionSlice, applySlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { useSyslogSettingsStore } from './settings'

/**
 * The logging service (OPNsense\Syslog\Api\ServiceController). Local and Remote
 * are applied by the same reconfigure, which activates what either has saved.
 */
export const useSyslogServiceStore = defineStore('settings/logging/service', () => {
  async function post(): Promise<unknown> {
    const settleDestinations = apply.checkpoint()
    // Not at the top of this store: the settings store uses this one.
    const { settings } = useSyslogSettingsStore()
    const response = await postJson('/syslog/service/reconfigure', {}, undefined, {
      timeout: RECONFIGURE_TIMEOUT,
    })
    if (StatusResultSchema.parse(response).status === 'ok') {
      settleDestinations()
      // Only its own failed reconfigure makes these pending, which was before this one.
      settings.settle()
    }
    return response
  }

  /** The last reconfigure, which never rejects here. */
  let last: Promise<unknown> = Promise.resolve()
  /**
   * Posts the reconfigure after any that still runs, as that can miss what was
   * just saved. When it succeeds, what either tab saved before it is settled.
   */
  function reconfigure(): Promise<unknown> {
    const call = last.then(post)
    last = call.catch(() => undefined)
    return call
  }

  /** The changes to the destinations. */
  const apply = applySlice({
    applied: 'settings.logging.remote.notify.applied',
    id: 'apply:syslog',
    run: reconfigure,
  })

  const reset = actionSlice<[]>({
    failed: msg('settings.logging.local.reset.failed'),
    done: msg('settings.logging.local.reset.done'),
    async run() {
      // Also restarts the logging and DHCP services (system_syslog_reset).
      const response = await postJson('/syslog/service/reset', {}, undefined, { timeout: 60_000 })
      // Refused, and the answer gives no reason.
      if (StatusResultSchema.parse(response).status !== 'ok') return []
    },
  })

  return { apply, reset, reconfigure }
})
