import { defineStore } from 'pinia'
import { systemTab } from '@/features/app/stores/systemTab'

/** Hardware settings (legacy system_advanced_misc.php), through the os-10sense plugin. */
export const useHardwareSettingsStore = defineStore('settings/system/hardware', () => ({
  performance: systemTab('hardware', 'performance', {
    crypto_hardware: 'multi',
    thermal_hardware: 'select',
    powerd_enable: 'flag',
    powerd_ac_mode: 'select',
    powerd_battery_mode: 'select',
    disablebeep: 'flag',
  }),
  storage: systemTab('hardware', 'storage', {
    use_mfs_var: 'flag',
    max_mfs_var: 'text',
    use_mfs_tmp: 'flag',
    max_mfs_tmp: 'text',
  }),
}))
