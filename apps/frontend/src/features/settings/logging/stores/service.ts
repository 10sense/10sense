import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { actionSlice, applySlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { reconfigureSyslog, syslogSource } from '../sources'
import { useSyslogSettingsStore } from './settings'

/**
 * The logging service (OPNsense\Syslog\Api\ServiceController). Local and Remote
 * are applied by the same reconfigure, which activates what either has saved.
 */
export const useSyslogServiceStore = defineStore('settings/logging/service', () => {
  /** The changes to the destinations. */
  const apply = applySlice(syslogSource, {
    // Only its own failed reconfigure makes the settings pending, which was before this one.
    // Not at the top of this store: the settings store uses this one.
    afterApply: () => useSyslogSettingsStore().settings.settle(),
  })

  /**
   * The reconfigure of the settings, as they are saved. When it succeeds, the
   * destinations saved before it started are settled too.
   */
  async function reconfigure(): Promise<unknown> {
    let settleDestinations = () => {}
    const response = await reconfigureSyslog(() => (settleDestinations = apply.checkpoint()))
    if (StatusResultSchema.parse(response).status === 'ok') settleDestinations()
    return response
  }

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
