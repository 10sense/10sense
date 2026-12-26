import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareLogSchema } from '@shared/zod/settings/updates/firmwareLog.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'

/**
 * The log of the last major upgrade (`log/{clear}`), which upstream offers as
 * the "Upgrade" audit while `product.product_log` says there is one. Read
 * when asked for; clearing it empties it on the firewall.
 */
export const useFirmwareLogStore = defineStore('settings/firmwareLog', () => {
  const text = ref('')
  const loading = ref(false)
  const error = ref<Message[] | null>(null)
  /** Cleared here: the firewall's `product_log` says so only after a reload. */
  const cleared = ref(false)

  async function ask(clear: 0 | 1, reason: Message) {
    loading.value = true
    try {
      text.value = FirmwareLogSchema.parse(
        await postJson(
          '/core/firmware/log/{clear}',
          {},
          { clear: String(clear) },
          // The same path clears it, which must not be sent twice.
          clear ? undefined : { retry: true }
        )
      )
      error.value = null
      return true
    } catch (e) {
      error.value = failure(e, reason)
      return false
    } finally {
      loading.value = false
    }
  }

  const load = () => ask(0, msg('settings.updates.audit.log.errors.load'))

  async function clear() {
    if (await ask(1, msg('settings.updates.audit.log.errors.clear'))) {
      text.value = ''
      cleared.value = true
    }
  }

  return { text, loading, error, cleared, load, clear }
})
