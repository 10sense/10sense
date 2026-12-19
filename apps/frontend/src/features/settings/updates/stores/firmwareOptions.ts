import { ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { FirmwareOptionsSchema } from '@shared/zod/settings/updates/firmwareSettings.dto'
import { getJson } from '@/lib/api'

/**
 * The firewall's list of mirrors (`get_options`), read once, to name the
 * mirror that the status shows. The Settings tab reads its own copy for its
 * form. A failure only leaves the mirror without a name: it is not shown.
 */
export const useFirmwareOptionsStore = defineStore('settings/firmwareOptions', () => {
  /** Mirror URL to its name; empty until read. */
  const mirrors = shallowRef<Record<string, string>>({})
  const loading = ref(false)
  let loaded = false

  async function load() {
    if (loaded || loading.value) return
    loading.value = true
    try {
      mirrors.value = FirmwareOptionsSchema.parse(
        await getJson('/core/firmware/get_options')
      ).mirrors
      loaded = true
    } catch {
      // Without names the URL is shown alone.
    } finally {
      loading.value = false
    }
  }

  /**
   * The name of the mirror a repository URL is on: the listed mirror that the
   * URL starts with (it adds the ABI path), the longest if several do. Empty for
   * a mirror of its own, and for the default's empty key.
   */
  function mirrorName(url: string) {
    let best = ''
    for (const base of Object.keys(mirrors.value)) {
      const root = base.replace(/\/+$/, '')
      if (root && (url === root || url.startsWith(`${root}/`)) && root.length > best.length) {
        best = base
      }
    }
    return best ? (mirrors.value[best] ?? '') : ''
  }

  return { mirrors, loading, load, mirrorName }
})
