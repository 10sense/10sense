import { defineStore } from 'pinia'
import { pluginSettingsForm } from '@/features/app/stores/pluginSettingsForm'

/** Hardware settings (legacy system_advanced_misc.php), through the os-10sense plugin. */
export const useHardwareSettingsStore = defineStore('settings/system/hardware', () => ({
  performance: pluginSettingsForm('hardware', 'performance', {
    crypto_hardware: 'multi',
    thermal_hardware: 'select',
    powerd_enable: 'flag',
    powerd_ac_mode: 'select',
    powerd_battery_mode: 'select',
    disablebeep: 'flag',
  }),
  storage: pluginSettingsForm('hardware', 'storage', {
    use_mfs_var: 'flag',
    max_mfs_var: 'text',
    use_mfs_tmp: 'flag',
    max_mfs_tmp: 'text',
  }),
}))
