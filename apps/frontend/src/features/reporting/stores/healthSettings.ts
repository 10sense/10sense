import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { HealthSettingsSchema } from '@shared/zod/reporting/health.dto'

export interface HealthSettingsForm {
  enabled: boolean
}

/** Whether the firewall collects reports (SystemhealthController). */
export const useHealthSettingsStore = defineStore('reporting/health/settings', () => {
  const settings = settingsFormSlice<HealthSettingsForm>({
    errors: {
      load: msg('reporting.health.settings.errors.load'),
      save: msg('reporting.health.settings.errors.save'),
      rejected: msg('reporting.health.settings.errors.rejected'),
    },
    saved: 'reporting.health.settings.saved',
    id: 'settings:health',
    async read() {
      const { systemhealth } = HealthSettingsSchema.parse(
        await getJson('/diagnostics/systemhealth/get')
      )
      return { form: { enabled: systemhealth.enabled === '1' }, options: null }
    },
    async write({ enabled }) {
      return saveOutcome(
        await postJson('/diagnostics/systemhealth/set', {
          systemhealth: { enabled: enabled ? '1' : '0' },
        }),
        'systemhealth'
      )
    },
    // Upstream answers "OK" here, where others answer "ok".
    async reconfigure() {
      const response = await postJson('/diagnostics/systemhealth/reconfigure', {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      })
      return isOk(response) ? { status: 'ok' } : response
    },
  })

  return { settings }
})

const isOk = (response: unknown) =>
  typeof response === 'object' &&
  response !== null &&
  'status' in response &&
  response.status === 'OK'
