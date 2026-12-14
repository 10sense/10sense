import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, saveOutcome, settingsFormSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { UnboundStatsSettingsSchema } from '@shared/zod/reporting/unbound.dto'

export interface UnboundStatsForm {
  stats: boolean
}

/** Whether Unbound keeps statistics (OPNsense\Unbound\Api\SettingsController, `general.stats`). */
export const useUnboundStatsSettingsStore = defineStore('reporting/unbound/settings', () => {
  const settings = settingsFormSlice<UnboundStatsForm>({
    errors: {
      load: msg('reporting.unbound.settings.errors.load'),
      save: msg('reporting.unbound.settings.errors.save'),
      rejected: msg('reporting.unbound.settings.errors.rejected'),
    },
    saved: 'reporting.unbound.settings.saved',
    id: 'settings:unbound-stats',
    async read() {
      const { unbound } = UnboundStatsSettingsSchema.parse(await getJson('/unbound/settings/get'))
      return { form: { stats: unbound.general.stats === '1' }, options: null }
    },
    async write({ stats }) {
      return saveOutcome(
        await postJson('/unbound/settings/set', {
          unbound: { general: { stats: stats ? '1' : '0' } },
        }),
        'unbound.general'
      )
    },
    // Upstream's page also restarts DHCP, which only turning Unbound on or off needs.
    reconfigure: () => postJson('/unbound/service/reconfigure', {}, undefined, { timeout: 60_000 }),
  })

  /** Erases the statistics, and restarts Unbound. */
  const reset = actionSlice<[]>({
    failed: msg('reporting.unbound.reset.failed'),
    done: msg('reporting.unbound.reset.done'),
    async run() {
      const response = await postJson('/unbound/overview/reset', {}, undefined, {
        timeout: 60_000,
      })
      if (StatusResultSchema.parse(response).status.trim() !== 'OK') return []
    },
  })

  return { settings, reset }
})
