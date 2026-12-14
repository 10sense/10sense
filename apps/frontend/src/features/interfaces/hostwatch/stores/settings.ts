import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { HostdiscoveryHostwatch } from '@shared/api/generated/rules/hostdiscovery'
import { msg } from '@shared/i18n/message'
import { nodeOf, readModel, writeModel, type ModelOptions, type ModelValues } from '@/lib/modelForm'
import { hostwatchFields } from '../fields'
import { useHostwatchServiceStore } from './service'

/** Host discovery's settings (SettingsController `get` and `set`). Saving applies them. */
export const useHostwatchSettingsStore = defineStore('interfaces/hostwatch/settings', () => {
  const service = useHostwatchServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('interfaces.hostwatch.settings.errors.load'),
      save: msg('interfaces.hostwatch.settings.errors.save'),
      rejected: msg('interfaces.hostwatch.settings.errors.rejected'),
    },
    saved: 'interfaces.hostwatch.settings.saved',
    id: 'settings:hostwatch',
    async read() {
      const node = nodeOf(await getJson('/hostdiscovery/settings/get'), 'hostdiscovery')
      const { values, options } = readModel(node, hostwatchFields)
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/hostdiscovery/settings/set', {
          hostdiscovery: writeModel(values, hostwatchFields),
        }),
        'hostdiscovery'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(hostwatchFields, HostdiscoveryHostwatch),
  })

  /**
   * The names of the interfaces hostwatch listens on, as saved: those chosen,
   * or every one it offers when none is. Null until loaded. The names are the
   * interfaces' descriptions, as the discovered hosts name them.
   */
  const listening = computed((): string[] | null => {
    const chosen = form.saved?.['general.interface']
    const offered = form.options?.['general.interface']
    if (!Array.isArray(chosen) || !offered) return null
    return offered
      .filter((option) => chosen.length === 0 || chosen.includes(option.value))
      .map((option) => option.label)
  })

  return { form, listening }
})
