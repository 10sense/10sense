import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { MonitMonit } from '@shared/api/generated/rules/monit'
import { msg } from '@shared/i18n/message'
import { nodeOf } from '@/lib/model/wire'
import { settingsFields } from '../fields'
import { useMonitServiceStore } from './service'

/**
 * The general settings (SettingsController `get_general`, and `set` with the
 * `general` node). Saving applies them, and whatever else of Monit was
 * pending, as upstream's Apply does.
 */
export const useMonitSettingsStore = defineStore('services/monit/settings', () => {
  const service = useMonitServiceStore()

  const form = modelSettingsSlice({
    errors: {
      load: msg('services.monit.settings.errors.load'),
      save: msg('services.monit.settings.errors.save'),
      rejected: msg('services.monit.settings.errors.rejected'),
    },
    saved: 'services.monit.settings.saved',
    id: 'settings:monit',
    fields: settingsFields,
    node: 'monit',
    // get_general answers the general node alone, under the model's name.
    get: async () => ({
      monit: { general: nodeOf(await getJson('/monit/settings/get_general'), 'monit') },
    }),
    set: (body) => postJson('/monit/settings/set', body),
    reconfigure: () => service.reconfigure(),
    rules: MonitMonit,
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))

  return { form, enabled }
})
