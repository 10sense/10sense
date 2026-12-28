import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { cause } from '@/lib/apiErrors'
import { msg, type Message } from '@shared/i18n/message'
import { SystemInformationSchema } from '@shared/zod/diagnostics/system.dto'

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
 * The firewall's OPNsense version, for features that newer releases add.
 * Read once (`diagnostics/system/system_information` answers quickly, unlike
 * `core/firmware/info`): switching the instance reloads the app.
 */
export const useFirewallVersionStore = defineStore('firewallVersion', () => {
  const version = ref<string | null>(null)
  /** Why the version is unknown after a failed read. */
  const error = ref<Message[] | null>(null)
  let reading: Promise<void> | null = null

  async function read() {
    try {
      const answer = await getJson('/diagnostics/system/system_information')
      const found = opnsenseVersion(SystemInformationSchema.parse(answer).versions)
      if (found === null) throw new Error('The system information names no OPNsense version')
      version.value = found
      error.value = null
    } catch (failed) {
      // Not `failure()`: the firewall's own message would not say what failed.
      error.value = [msg('app.firewall_version.errors.load'), cause(failed)]
      reading = null
    }
  }

  /** Reads the version unless it was read; a failure leaves it unknown and may be retried. */
  const load = (): Promise<void> => (reading ??= read())

  /** Whether the firewall runs `minimum` or later; null while the version is unknown. */
  const atLeast = (minimum: string): boolean | null =>
    version.value === null ? null : isAtLeast(version.value, minimum)

  return { version, error, load, atLeast }
})
