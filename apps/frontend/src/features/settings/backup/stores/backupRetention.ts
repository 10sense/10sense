import { defineStore } from 'pinia'
import { pluginSettingsForm } from '@/features/app/stores/pluginSettingsForm'

/** How many old configurations are kept (legacy diag_backup.php), through the os-10sense plugin. */
export const useBackupRetentionStore = defineStore('settings/system/backup', () => ({
  retention: pluginSettingsForm('backup', 'backups', { count: 'text' }),
}))
