import { defineStore } from 'pinia'
import { pluginSettingsForm } from '@/features/app/stores/pluginSettingsForm'

/** Management access (legacy system_advanced_admin.php), through the os-10sense plugin. */
export const useManagementSettingsStore = defineStore('settings/system/management', () => ({
  web: pluginSettingsForm('management', 'web', {
    ssl_certref: 'select',
    webguiport: 'text',
    webguiinterfaces: 'multi',
    http_redirect: 'flag',
    session_timeout: 'text',
    login_messages: 'flag',
    ssl_ciphers: 'multi',
    ssl_hsts: 'flag',
    dns_rebind_check: 'flag',
    althostnames: 'text',
    http_referer_check: 'flag',
    compression: 'select',
    httpaccesslog: 'flag',
    loglighttpd: 'flag',
  }),
  ssh: pluginSettingsForm('management', 'ssh', {
    enablesshd: 'flag',
    sshport: 'text',
    sshinterfaces: 'multi',
    sshdpermitrootlogin: 'flag',
    sshpasswordauth: 'flag',
    ssh_kex: 'multi',
    ssh_ciphers: 'multi',
    ssh_macs: 'multi',
    ssh_keys: 'multi',
    ssh_keysig: 'multi',
    ssh_rekeylimit: 'select',
  }),
  console: pluginSettingsForm('management', 'console', {
    primaryconsole: 'select',
    secondaryconsole: 'select',
    serialspeed: 'select',
    serialusb: 'flag',
    console_menu_password: 'flag',
    autologout: 'text',
  }),
}))
