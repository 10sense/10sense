import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { KeaKeaDhcpv4 } from '@shared/api/generated/rules/kea'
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
 * The DHCPv4 settings (Dhcpv4Controller `get`/`set`). Saving applies them, and
 * whatever else of Kea was pending, as upstream's Apply does.
 */
export const useKeaDhcpv4SettingsStore = defineStore('services/kea/dhcpv4/settings', () => {
  const service = useKeaServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.kea.dhcpv4.settings.errors.load'),
      save: msg('services.kea.dhcpv4.settings.errors.save'),
      rejected: msg('services.kea.dhcpv4.settings.errors.rejected'),
    },
    saved: 'services.kea.dhcpv4.settings.saved',
    id: 'settings:kea-dhcpv4',
    async read() {
      const { values, options } = readModel(
        nodeOf(await getJson('/kea/dhcpv4/get'), 'dhcpv4'),
        fields
      )
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/kea/dhcpv4/set', { dhcpv4: writeModel(values, fields) }),
        'dhcpv4'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(fields, KeaKeaDhcpv4),
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved['general.enabled'] === true : null))
  /** Kea runs on a configuration file kept by hand, so the records are not used. */
  const manual = computed(() => form.saved?.['general.manual_config'] === true)

  return { form, enabled, manual }
})
