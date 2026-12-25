import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { KeaKeaDdns } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { settingsFields } from '../fields'
import { useKeaServiceStore } from '../../stores/service'

/**
 * The DDNS agent's settings (DdnsController `get`/`set`). Kea's reconfigure
 * applies them, and whatever else of Kea was pending, as upstream's Apply.
 */
export const useKeaDdnsSettingsStore = defineStore('services/kea/ddns/settings', () => {
  const service = useKeaServiceStore()

  const form = modelSettingsSlice({
    errors: {
      load: msg('services.kea.ddns.settings.errors.load'),
      save: msg('services.kea.ddns.settings.errors.save'),
      rejected: msg('services.kea.ddns.settings.errors.rejected'),
    },
    saved: 'services.kea.ddns.settings.saved',
    id: 'settings:kea-ddns',
    fields: settingsFields,
    node: 'ddns',
    get: () => getJson('/kea/ddns/get'),
    set: (body) => postJson('/kea/ddns/set', body),
    reconfigure: () => service.reconfigure(),
    rules: KeaKeaDdns,
  })

  return { form }
})
