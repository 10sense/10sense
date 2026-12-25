import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { HostdiscoveryHostwatch } from '@shared/api/generated/rules/hostdiscovery'
import { msg } from '@shared/i18n/message'
import { hostwatchFields } from '../fields'
import { useHostwatchServiceStore } from './service'

/** Host discovery's settings (SettingsController `get` and `set`). Saving applies them. */
export const useHostwatchSettingsStore = defineStore('interfaces/hostwatch/settings', () => {
  const service = useHostwatchServiceStore()

  const form = modelSettingsSlice({
    errors: {
      load: msg('interfaces.hostwatch.settings.errors.load'),
      save: msg('interfaces.hostwatch.settings.errors.save'),
      rejected: msg('interfaces.hostwatch.settings.errors.rejected'),
    },
    saved: 'interfaces.hostwatch.settings.saved',
    id: 'settings:hostwatch',
    fields: hostwatchFields,
    node: 'hostdiscovery',
    get: () => getJson('/hostdiscovery/settings/get'),
    set: (body) => postJson('/hostdiscovery/settings/set', body),
    reconfigure: () => service.reconfigure(),
    rules: HostdiscoveryHostwatch,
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
