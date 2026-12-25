import { defineStore } from 'pinia'
import { pluginSettingsForm } from '@/features/app/stores/pluginSettingsForm'

/** General settings (legacy system_general.php), through the os-10sense plugin. */
export const useGeneralSettingsStore = defineStore('settings/system/general', () => ({
  identity: pluginSettingsForm(
    'general',
    'identity',
    { hostname: 'text', domain: 'text', timezone: 'select', deployment: 'select' },
    // Upstream edits it on the admin access page, so it needs that page's privilege.
    ['deployment']
  ),
  network: pluginSettingsForm('general', 'network', {
    prefer_ipv4: 'flag',
    dnsservers: 'text',
    dnssearchdomain: 'text',
    dnsallowoverride: 'flag',
    dnslocalhost: 'flag',
    gw_switch_default: 'flag',
  }),
  appearance: pluginSettingsForm('general', 'appearance', { language: 'select' }),
}))
