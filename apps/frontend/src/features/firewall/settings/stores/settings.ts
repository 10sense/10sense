import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { FirewallSettingsSchema } from '@shared/zod/firewall/settings.dto'
import { readModel, type ModelOptions, type ModelValues } from '@/lib/model/wire'
import { settingsFormSlice } from '@/store/slices'
import { tabFields, type SettingsTab } from '../fields'
import { sampleSettings } from '../sample'
import { settingsValidator } from '../validation'

/**
 * Firewall › Settings, a form a tab, each saving its own fields. The API
 * (SettingsController) comes with OPNsense 27.1: until then the forms read
 * sample settings in its shape, and cannot be saved.
 */
export const useFirewallSettingsStore = defineStore('firewall/settings', () => {
  function form(tab: SettingsTab) {
    const fields = tabFields(tab)
    return settingsFormSlice<ModelValues, ModelOptions>({
      errors: {
        load: msg('firewall.settings.errors.load'),
        save: msg('firewall.settings.errors.save'),
        rejected: msg('firewall.settings.errors.rejected'),
      },
      saved: 'firewall.settings.saved',
      id: `settings:firewall-${tab}`,
      async read() {
        const { filter } = FirewallSettingsSchema.parse(sampleSettings())
        const { values, options } = readModel(filter.settings, fields)
        return { form: values, options }
      },
      write: () => Promise.reject(new Error('The settings are samples')),
      validator: settingsValidator(fields),
    })
  }

  return {
    filter: form('filter'),
    nat: form('nat'),
    logging: form('logging'),
    aliases: form('aliases'),
  }
})
