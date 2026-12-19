import { defineStore } from 'pinia'
import { systemTab } from '@/features/app/stores/systemTab'

/** The authentication policy (legacy system_advanced_admin.php), through the os-10sense plugin. */
export const useAuthPolicyStore = defineStore('settings/system/authentication', () => ({
  policy: systemTab('authentication', 'policy', {
    authmode: 'multi',
    sudo_allow_wheel: 'select',
    user_allow_gen_token: 'multi',
    noroot: 'flag',
  }),
}))
