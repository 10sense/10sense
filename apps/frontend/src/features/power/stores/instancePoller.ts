import { defineStore } from 'pinia'
import { promiseTimeout } from '@vueuse/core'
import { getJson } from '@/lib/api'
import { SystemTimeSchema } from '@shared/zod/diagnostics/system.dto'

/** How long the firewall gets to go down before it is asked anything (ms), as upstream. */
const BOOT_DELAY = 45_000
/** The timeout of a poll, and the pause after one that failed (ms), as upstream. */
const POLL_INTERVAL = 2500

/**
 * Whether a firewall that restarts or shuts down answers again, asked with
 * `diagnostics/system/system_time`.
 *
 * As upstream (reboot.volt), the first answer after the delay counts: a
 * firewall that takes longer than that to go down is taken to be back.
 */
export const useInstancePollerStore = defineStore('power/instance-poller', () => {
  async function answers() {
    try {
      SystemTimeSchema.parse(
        // Sent as it is, also while the app takes the firewall for down: this
        // poll is what watches it come back.
        await getJson('/diagnostics/system/system_time', undefined, undefined, {
          timeout: POLL_INTERVAL,
          retry: false,
        })
      )
      return true
    } catch {
      // Still down, which is what is expected.
      return false
    }
  }

  /** Resolves once the firewall answers again. Call it once it agreed to restart or shut down. */
  async function waitForInstance() {
    await promiseTimeout(BOOT_DELAY)
    while (!(await answers())) await promiseTimeout(POLL_INTERVAL)
  }

  return { waitForInstance }
})
