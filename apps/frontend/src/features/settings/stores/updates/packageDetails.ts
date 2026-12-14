import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareDetailsSchema } from '@shared/zod/settings/updates/firmwareDetails.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { isAddressablePackageName } from './packageName'

export interface PackageDetails {
  loading: boolean
  /** The firewall's text; null while loading, on failure, or when it has none. */
  text: string | null
  error: Message[] | null
  /** The answer came, and it is that the firewall has no details. */
  hasNone: boolean
}

/**
 * The details text of packages (`details/{package}`), read when one is first
 * shown and kept: the update list asks for many, one at a time. A failed read is
 * tried again the next time. The text comes from the package repository:
 * untrusted, shown as text only.
 */
export const usePackageDetailsStore = defineStore('settings/packageDetails', () => {
  const byName = shallowReactive(new Map<string, PackageDetails>())

  async function load(name: string) {
    const held = byName.get(name)
    if (held && (held.loading || !held.error)) return
    if (!isAddressablePackageName(name)) return
    byName.set(name, { loading: true, text: null, error: null, hasNone: false })
    try {
      const text = FirmwareDetailsSchema.parse(
        await postJson('/core/firmware/details/{package}', {}, { package: name })
      )
      byName.set(name, { loading: false, text, error: null, hasNone: text === null })
    } catch (e) {
      const error = failure(e, msg('settings.updates.status.detail.details.errors.load'))
      byName.set(name, { loading: false, text: null, error, hasNone: false })
    }
  }

  const get = (name: string) => byName.get(name)

  return { get, load }
})
