import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { KeaKeaDhcpv4 } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { settingsFields } from '../fields'
import { useKeaServiceStore } from '../../stores/service'

/**
 * The DHCPv4 settings (Dhcpv4Controller `get`/`set`). Saving applies them, and
 * whatever else of Kea was pending, as upstream's Apply does.
 */
export const useKeaDhcpv4SettingsStore = defineStore('services/kea/dhcpv4/settings', () => {
  const service = useKeaServiceStore()

  const form = modelSettingsSlice({
    errors: {
      load: msg('services.kea.dhcpv4.settings.errors.load'),
      save: msg('services.kea.dhcpv4.settings.errors.save'),
      rejected: msg('services.kea.dhcpv4.settings.errors.rejected'),
    },
    saved: 'services.kea.dhcpv4.settings.saved',
    id: 'settings:kea-dhcpv4',
    fields: settingsFields,
    node: 'dhcpv4',
    get: () => getJson('/kea/dhcpv4/get'),
    set: (body) => postJson('/kea/dhcpv4/set', body),
    reconfigure: () => service.reconfigure(),
    rules: KeaKeaDhcpv4,
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))
  /** Kea runs on a configuration file kept by hand, so the records are not used. */
  const manual = computed(() => form.saved?.['general.manual_config'] === true)

  return { form, enabled, manual }
})
