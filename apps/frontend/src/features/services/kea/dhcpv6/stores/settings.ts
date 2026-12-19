import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { KeaKeaDhcpv6 } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import {
  groupFields,
  nodeOf,
  readModel,
  writeModel,
  type ModelOptions,
  type ModelValues,
} from '@/lib/modelForm'
import { settingsGroups } from '../fields'
import { useKeaServiceStore } from '../../stores/service'

const fields = groupFields(settingsGroups)

/**
 * The DHCPv6 settings (Dhcpv6Controller `get`/`set`). Saving applies them, and
 * whatever else of Kea was pending, as upstream's Apply does.
 */
export const useKeaDhcpv6SettingsStore = defineStore('services/kea/dhcpv6/settings', () => {
  const service = useKeaServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.kea.dhcpv6.settings.errors.load'),
      save: msg('services.kea.dhcpv6.settings.errors.save'),
      rejected: msg('services.kea.dhcpv6.settings.errors.rejected'),
    },
    saved: 'services.kea.dhcpv6.settings.saved',
    id: 'settings:kea-dhcpv6',
    async read() {
      const { values, options } = readModel(
        nodeOf(await getJson('/kea/dhcpv6/get'), 'dhcpv6'),
        fields
      )
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/kea/dhcpv6/set', { dhcpv6: writeModel(values, fields) }),
        'dhcpv6'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(fields, KeaKeaDhcpv6),
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))
  /** Kea runs on a configuration file kept by hand, so the records are not used. */
  const manual = computed(() => form.saved?.['general.manual_config'] === true)

  return { form, enabled, manual }
})
