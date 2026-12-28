import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { cause } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { msg } from '@shared/i18n/message'
import { SystemInformationSchema } from '@shared/zod/diagnostics/system.dto'
import { dataSlice } from './slices/data'

/** `26.7.7` from `OPNsense 26.7.7_1-amd64`; null when the list has no OPNsense entry. */
export function opnsenseVersion(versions: readonly string[]): string | null {
  for (const entry of versions) {
    const match = /^OPNsense\s+(\d+(?:\.\d+)*)/.exec(entry)
    if (match?.[1]) return match[1]
  }
  return null
}

/** Whether `version` is `minimum` or later, part by part (`26.7.10` is after `26.7.8`). */
export function isAtLeast(version: string, minimum: string): boolean {
  const have = version.split('.').map(Number)
  const need = minimum.split('.').map(Number)
  for (let i = 0; i < Math.max(have.length, need.length); i++) {
    const diff = (have[i] ?? 0) - (need[i] ?? 0)
    if (diff !== 0) return diff > 0
  }
  return true
}

/**
 * The firewall's name and versions, and whether it has updates
 * (`diagnostics/system/system_information`). Read once and kept: again only
 * when asked to (`refresh`), after a failure, and once the answer is outdated,
 * as after a reboot. Switching the instance reloads the app.
 */
export const useSystemInformationStore = defineStore('systemInformation', () => {
  const information = dataSlice({
    loadFailed: msg('app.system_information.errors.load'),
    // Not `failure()`: the firewall's own message would not say what failed.
    describeError: (error, what) => [what, cause(error)],
    async fetch() {
      const answer = SystemInformationSchema.parse(
        await getJson('/diagnostics/system/system_information')
      )
      const version = opnsenseVersion(answer.versions)
      if (version === null) throw new Error('The system information names no OPNsense version')
      return { ...answer, version }
    },
  })

  /** The read under way. */
  let pending: Promise<void> | null = null
  /** The answer may no longer be true. */
  let outdated = false

  /** Reads again what was outdated while it was on its way. */
  async function read() {
    do {
      outdated = false
      await information.load()
    } while (outdated)
  }

  /** Reads the information now. Callers at the same time share one read. */
  const refresh = (): Promise<void> => (pending ??= read().finally(() => (pending = null)))

  /** Reads the information unless there is a current answer; a failed read is tried again. */
  const ensure = (): Promise<void> =>
    information.data && !information.error && !outdated ? Promise.resolve() : refresh()

  /** The versions may have changed: the next `ensure` reads again, the old answer stays until then. */
  function invalidate() {
    outdated = true
  }
  bus.on('instance:up', invalidate)

  /** The OPNsense version, for features that newer releases add; null while it is unknown. */
  const version = computed(() => information.data?.version ?? null)

  /** Whether the firewall runs `minimum` or later; null while the version is unknown. */
  const atLeast = (minimum: string): boolean | null =>
    version.value === null ? null : isAtLeast(version.value, minimum)

  return { information, version, refresh, ensure, invalidate, atLeast }
})
