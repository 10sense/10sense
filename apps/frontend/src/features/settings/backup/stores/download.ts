import { ref } from 'vue'
import { defineStore } from 'pinia'
import { z } from 'zod'
import { msg, text, type Message } from '@shared/i18n/message'
import { downloadFailure, postDownload } from '@/lib/download'
import { actionSlice } from '@/store/slices'

/** The firewall exports the graph data, and encrypts, before it answers. */
const DOWNLOAD_TIMEOUT = 120_000

/** What the plugin answers instead of the file. */
const RefusalSchema = z.object({ result: z.literal('failed'), message: z.string().optional() })

/**
 * Downloading the configuration in use, through the os-10sense plugin, which
 * takes the options of the legacy page.
 */
export const useBackupDownloadStore = defineStore('settings/backup/download', () => {
  const skipRrd = ref(true)
  const encrypt = ref(false)
  const password = ref('')
  const confirmation = ref('')
  const passwordError = ref<Message | null>(null)
  const confirmationError = ref<Message | null>(null)
  function validate(): boolean {
    passwordError.value = confirmationError.value = null
    if (!encrypt.value) return true
    if (!password.value || !confirmation.value) {
      const required = msg('settings.backup.backups.download.fields.password.validation.required')
      if (!password.value) passwordError.value = required
      else confirmationError.value = required
      return false
    }
    if (password.value !== confirmation.value) {
      confirmationError.value = msg(
        'settings.backup.backups.download.fields.confirmation.validation.mismatch'
      )
      return false
    }
    return true
  }

  const download = actionSlice<[]>({
    failed: msg('settings.backup.backups.errors.download'),
    failure: downloadFailure,
    async run() {
      if (!validate()) return []
      const refusal = await postDownload(
        '/tensense/backup/download',
        {
          download: {
            rrd: skipRrd.value ? '0' : '1',
            password: encrypt.value ? password.value : '',
          },
        },
        { fallbackName: 'config.xml', timeout: DOWNLOAD_TIMEOUT }
      )
      if (refusal !== undefined) {
        const { message } = RefusalSchema.parse(refusal)
        return message ? [text(message)] : []
      }
      password.value = confirmation.value = ''
    },
  })

  return {
    skipRrd,
    encrypt,
    password,
    confirmation,
    passwordError,
    confirmationError,
    download,
  }
})
