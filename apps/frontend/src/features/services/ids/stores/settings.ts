import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { IDSIDS } from '@shared/api/generated/rules/ids'
import { msg } from '@shared/i18n/message'
import { OptionListSchema, selectedListOf } from '@shared/zod/common.dto'
import { nodeOf, readModel, writeModel, type ModelOptions, type ModelValues } from '@/lib/modelForm'
import { settingsFields } from '../fields'
import { useIdsServiceStore } from './service'

/**
 * The general settings (SettingsController `get`/`set`). Saving applies them,
 * and whatever rules were pending, as upstream's Apply does.
 */
export const useIdsSettingsStore = defineStore('services/ids/settings', () => {
  const service = useIdsServiceStore()
  /** The cron job that downloads the rules, once the first apply has made it. */
  const updateCron = ref<string | null>(null)

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.intrusion_detection.settings.errors.load'),
      save: msg('services.intrusion_detection.settings.errors.save'),
      rejected: msg('services.intrusion_detection.settings.errors.rejected'),
    },
    saved: 'services.intrusion_detection.settings.saved',
    id: 'settings:ids',
    async read() {
      const node = nodeOf(await getJson('/ids/settings/get'), 'ids')
      const general = nodeOf(node, 'general')
      updateCron.value =
        selectedListOf(OptionListSchema.parse(general.UpdateCron ?? {})).find(Boolean) ?? null
      const { values, options } = readModel(node, settingsFields)
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/ids/settings/set', { ids: writeModel(values, settingsFields) }),
        'ids'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(settingsFields, IDSIDS),
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))

  return { form, enabled, updateCron }
})
