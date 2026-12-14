import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { KeaKeaDdns } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { nodeOf, readModel, writeModel, type ModelOptions, type ModelValues } from '@/lib/modelForm'
import { settingsFields } from '../fields'
import { useKeaServiceStore } from '../../stores/service'

/**
 * The DDNS agent's settings (DdnsController `get`/`set`). Kea's reconfigure
 * applies them, and whatever else of Kea was pending, as upstream's Apply.
 */
export const useKeaDdnsSettingsStore = defineStore('services/kea/ddns/settings', () => {
  const service = useKeaServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.kea.ddns.settings.errors.load'),
      save: msg('services.kea.ddns.settings.errors.save'),
      rejected: msg('services.kea.ddns.settings.errors.rejected'),
    },
    saved: 'services.kea.ddns.settings.saved',
    id: 'settings:kea-ddns',
    async read() {
      const { values, options } = readModel(
        nodeOf(await getJson('/kea/ddns/get'), 'ddns'),
        settingsFields
      )
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/kea/ddns/set', { ddns: writeModel(values, settingsFields) }),
        'ddns'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(settingsFields, KeaKeaDdns),
  })

  return { form }
})
