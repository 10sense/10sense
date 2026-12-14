import { defineStore } from 'pinia'
import { systemTab } from './tab'

/** How many old configurations are kept (legacy diag_backup.php), through the os-10sense plugin. */
export const useBackupRetentionStore = defineStore('settings/system/backup', () => ({
  retention: systemTab('backup', 'backups', { count: 'text' }),
}))
