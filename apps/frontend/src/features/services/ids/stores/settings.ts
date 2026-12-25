import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { IDSIDS } from '@shared/api/generated/rules/ids'
import { msg } from '@shared/i18n/message'
import { OptionListSchema, selectedListOf } from '@shared/zod/common.dto'
import { nodeOf } from '@/lib/model/wire'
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

  const form = modelSettingsSlice({
    errors: {
      load: msg('services.intrusion_detection.settings.errors.load'),
      save: msg('services.intrusion_detection.settings.errors.save'),
      rejected: msg('services.intrusion_detection.settings.errors.rejected'),
    },
    saved: 'services.intrusion_detection.settings.saved',
    id: 'settings:ids',
    fields: settingsFields,
    node: 'ids',
    async get() {
      const settings = await getJson('/ids/settings/get')
      const general = nodeOf(nodeOf(settings, 'ids'), 'general')
      updateCron.value =
        selectedListOf(OptionListSchema.parse(general.UpdateCron ?? {})).find(Boolean) ?? null
      return settings
    },
    set: (body) => postJson('/ids/settings/set', body),
    reconfigure: () => service.reconfigure(),
    rules: IDSIDS,
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))

  return { form, enabled, updateCron }
})
