import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelValidator } from '@/features/app/validation/formValidator'
import { DnsmasqDnsmasq } from '@shared/api/generated/rules/dnsmasq'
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
import { useDnsmasqServiceStore } from './service'

const fields = groupFields(settingsGroups)

/**
 * The general settings (SettingsController `get`/`set`). Saving applies them,
 * and whatever else of Dnsmasq was pending, as upstream's Apply does.
 */
export const useDnsmasqSettingsStore = defineStore('services/dnsmasq/settings', () => {
  const service = useDnsmasqServiceStore()

  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('services.dnsmasq.settings.errors.load'),
      save: msg('services.dnsmasq.settings.errors.save'),
      rejected: msg('services.dnsmasq.settings.errors.rejected'),
    },
    saved: 'services.dnsmasq.settings.saved',
    id: 'settings:dnsmasq',
    async read() {
      const node = nodeOf(await getJson('/dnsmasq/settings/get'), 'dnsmasq')
      const { values, options } = readModel(node, fields)
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/dnsmasq/settings/set', { dnsmasq: writeModel(values, fields) }),
        'dnsmasq'
      )
    },
    reconfigure: () => service.reconfigure(),
    validator: modelValidator(fields, DnsmasqDnsmasq),
  })

  /** As saved: null until loaded. */
  const enabled = computed(() => (form.saved ? form.saved.enable === true : null))

  /**
   * Whether Dnsmasq serves DHCP on an interface, as saved: it listens there
   * (on every interface when none is chosen) and DHCP is not disabled there.
   * True until the settings have loaded.
   */
  function servesDhcp(key: string): boolean {
    const saved = form.saved
    if (!saved) return true
    const listens = [saved.interface ?? []].flat()
    const excluded = [saved['dhcp.no_interface'] ?? []].flat()
    return (listens.length === 0 || listens.includes(key)) && !excluded.includes(key)
  }

  return { form, enabled, servesDhcp }
})
