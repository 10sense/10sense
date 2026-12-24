import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { InterfacesSettings } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { InterfaceSettingsSchema, type Duids } from '@shared/zod/interfaces/settings.dto'
import {
  nodeOf,
  readModel,
  writeModel,
  type ModelField,
  type ModelOptions,
  type ModelValues,
} from '@/lib/modelForm'
import { generalFields, ipv6Fields } from '../fields'

/**
 * The global interface settings (OPNsense\Interfaces\Api\SettingsController):
 * a form per tab over the one model. Each saves only its own fields, which
 * `set` accepts, so a tab never saves what the user left unsaved in the other;
 * Apply saves and then applies them all (`reconfigure`), as upstream's Apply.
 */
export const useInterfaceSettingsStore = defineStore('interfaces/settings', () => {
  /** The DUIDs the IPv6 tab offers to insert; empty until loaded. */
  const duids = ref<Duids>({})

  async function read(fields: readonly ModelField[]) {
    const response = await getJson('/interfaces/settings/get')
    duids.value = InterfaceSettingsSchema.parse(response).duids
    const { values, options } = readModel(nodeOf(response, 'settings'), fields)
    return { form: values, options }
  }

  const reconfigure = () =>
    postJson('/interfaces/settings/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })

  function tab(fields: readonly ModelField[], id: string) {
    return settingsFormSlice<ModelValues, ModelOptions>({
      errors: {
        load: msg('interfaces.settings.errors.load'),
        save: msg('interfaces.settings.errors.save'),
        rejected: msg('interfaces.settings.errors.rejected'),
      },
      saved: 'interfaces.settings.saved',
      id,
      read: () => read(fields),
      async write(values) {
        return saveOutcome(
          await postJson('/interfaces/settings/set', { settings: writeModel(values, fields) }),
          'settings'
        )
      },
      reconfigure,
      validator: modelValidator(fields, InterfacesSettings),
    })
  }

  const general = tab(generalFields, 'settings:interfaces:general')
  const ipv6 = tab(ipv6Fields, 'settings:interfaces:ipv6')

  return { general, ipv6, duids }
})
