import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { modelSettingsSlice } from '@/store/slices'
import { DnsmasqDnsmasq } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { settingsFields } from '../fields'
import { useDnsmasqServiceStore } from './service'

/**
 * The general settings (SettingsController `get`/`set`). Saving applies them,
 * and whatever else of Dnsmasq was pending, as upstream's Apply does.
 */
export const useDnsmasqSettingsStore = defineStore('services/dnsmasq/settings', () => {
  const service = useDnsmasqServiceStore()

  const form = modelSettingsSlice({
    errors: {
      load: msg('services.dnsmasq.settings.errors.load'),
      save: msg('services.dnsmasq.settings.errors.save'),
      rejected: msg('services.dnsmasq.settings.errors.rejected'),
    },
    saved: 'services.dnsmasq.settings.saved',
    id: 'settings:dnsmasq',
    fields: settingsFields,
    node: 'dnsmasq',
    get: () => getJson('/dnsmasq/settings/get'),
    set: (body) => postJson('/dnsmasq/settings/set', body),
    reconfigure: () => service.reconfigure(),
    rules: DnsmasqDnsmasq,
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
