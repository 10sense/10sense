import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareDetailsSchema } from '@shared/zod/settings/updates/firmwareDetails.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'

/**
 * The details text of one plugin (`details/{package}`), for the drawer that
 * shows it. Its failure is the drawer's card to show, not the drawer's to fail.
 * The text comes from the package repository: untrusted, shown as text only.
 */
export const usePluginDetailsStore = defineStore('settings/pluginDetails', () => {
  /** The plugin the state is about. */
  const name = ref('')
  const text = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)
  /** The answer came, and it is that the firewall has no details. */
  const isAnswered = ref(false)
  const hasNone = computed(() => isAnswered.value && text.value === null)

  let latest = 0

  async function load(packageName: string) {
    const call = ++latest
    name.value = packageName
    text.value = null
    isAnswered.value = false
    error.value = null
    loading.value = true
    try {
      const details = FirmwareDetailsSchema.parse(
        await postJson('/core/firmware/details/{package}', {}, { package: packageName })
      )
      if (call !== latest) return
      text.value = details
      isAnswered.value = true
    } catch (e) {
      if (call !== latest) return
      error.value = failure(e, msg('settings.updates.plugins.details.errors.load'))
    } finally {
      if (call === latest) loading.value = false
    }
  }

  return { name, text, loading, error, hasNone, load }
})
