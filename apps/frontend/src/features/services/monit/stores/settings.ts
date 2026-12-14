import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { MonitMonit } from '@shared/api/generated/rules/monit'
import { msg } from '@shared/i18n/message'
import { nodeOf, readModel, writeModel, type ModelOptions, type ModelValues } from '@/lib/modelForm'
import { groupFields } from '../../dnsmasq/fields'
import { settingsGroups } from '../fields'
import { useMonitServiceStore } from './service'

const fields = groupFields(settingsGroups)

/**
 * The general settings (SettingsController `get_general`, and `set` with the
 * `general` node). Saving applies them, and whatever else of Monit was
 * pending, as upstream's Apply does.
 */
export const useMonitSettingsStore = defineStore('services/monit/settings', () => {
  const service = useMonitServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.monit.settings.errors.load'),
      save: msg('services.monit.settings.errors.save'),
      rejected: msg('services.monit.settings.errors.rejected'),
    },
    saved: 'services.monit.settings.saved',
    id: 'settings:monit',
    async read() {
      // get_general answers the general node alone, without its name.
      const general = nodeOf(await getJson('/monit/settings/get_general'), 'monit')
      const { values, options } = readModel({ general }, fields)
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/monit/settings/set', { monit: writeModel(values, fields) }),
        'monit'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(fields, MonitMonit),
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))

  return { form, enabled }
})
