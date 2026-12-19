import { defineStore } from 'pinia'
import { systemTab } from '@/features/app/stores/systemTab'

/** General settings (legacy system_general.php), through the os-10sense plugin. */
export const useGeneralSettingsStore = defineStore('settings/system/general', () => ({
  identity: systemTab(
    'general',
    'identity',
    { hostname: 'text', domain: 'text', timezone: 'select', deployment: 'select' },
    // Upstream edits it on the admin access page, so it needs that page's privilege.
    ['deployment']
  ),
  network: systemTab('general', 'network', {
    prefer_ipv4: 'flag',
    dnsservers: 'text',
    dnssearchdomain: 'text',
    dnsallowoverride: 'flag',
    dnslocalhost: 'flag',
    gw_switch_default: 'flag',
  }),
  appearance: systemTab('general', 'appearance', { language: 'select', theme: 'select' }),
}))
