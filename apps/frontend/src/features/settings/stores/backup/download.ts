import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { z } from 'zod'
import { msg, text, type Message } from '@shared/i18n/message'
import { downloadFailure, downloadFile, postDownload } from '@/lib/download'
import { actionSlice } from '@/store/slices'

/** The firewall exports the graph data, and encrypts, before it answers. */
const DOWNLOAD_TIMEOUT = 120_000

/** What the plugin answers instead of the file. */
const RefusalSchema = z.object({ result: z.literal('failed'), message: z.string().optional() })

/**
 * Downloading the configuration in use. The os-10sense plugin takes the options
 * of the legacy page; without it the core API sends the plain configuration.
 */
export const useBackupDownloadStore = defineStore('settings/backup/download', () => {
  const skipRrd = ref(true)
  const encrypt = ref(false)
  const password = ref('')
  const confirmation = ref('')
  const passwordError = ref<Message | null>(null)
  const confirmationError = ref<Message | null>(null)
  /** The firewall's plugin has no download. */
  const missing = ref(false)

  /** Nothing but what the core API does anyway. */
  const plain = computed(() => skipRrd.value && !encrypt.value)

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

  const fromCore = () =>
    downloadFile('/core/backup/download/{host}', { host: 'this' }, { fallbackName: 'config.xml' })

  const download = actionSlice<[]>({
    failed: msg('settings.backup.backups.errors.download'),
    failure: downloadFailure,
    async run() {
      if (!validate()) return []
      if (missing.value && plain.value) return fromCore()
      try {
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
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 404) throw error
        missing.value = true
        // Never a plain file in place of the one asked for.
        if (!plain.value) return [msg('settings.backup.backups.download.unsupported')]
        return fromCore()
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
    missing,
    plain,
    download,
  }
})
