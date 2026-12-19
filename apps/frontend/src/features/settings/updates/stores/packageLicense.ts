import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareLicenseSchema } from '@shared/zod/settings/updates/firmwareInfo.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'

/**
 * The license text of one package (`license/{package}`), for the drawer that
 * shows it. The text is the package's own file: untrusted, shown as text only.
 */
export const usePackageLicenseStore = defineStore('settings/packageLicense', () => {
  /** The package the state is about. */
  const name = ref('')
  const text = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)
  /** The answer came, and it is that the package has no license file. */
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
      const license = FirmwareLicenseSchema.parse(
        await postJson('/core/firmware/license/{package}', {}, { package: packageName })
      )
      if (call !== latest) return
      text.value = license
      isAnswered.value = true
    } catch (e) {
      if (call !== latest) return
      error.value = failure(e, msg('settings.updates.packages.license.errors.load'))
    } finally {
      if (call === latest) loading.value = false
    }
  }

  return { name, text, loading, error, hasNone, load }
})
