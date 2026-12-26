import { ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { failure, isDenied } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { actionSlice } from '@/store/slices'
import { msg, text, type Message } from '@shared/i18n/message'
import {
  DefaultsSchema,
  FactoryDefaultsResultSchema,
} from '@shared/zod/settings/backup/defaults.dto'

/**
 * Why the request threw. Only a refusal is "could not reset": a 403 or an answer
 * below 500 with an error message. A timeout, a lost connection, a 5xx or an answer that
 * cannot be read may come after the firewall scheduled the reset, so those are
 * "not confirmed".
 */
function resetFailure(error: unknown, what: Message): Message[] {
  if (isAxiosError(error)) {
    const { status = 500, data } = error.response ?? {}
    const hasReason = data && typeof data === 'object' && 'errorMessage' in data
    if (isDenied(error) || (hasReason && status < 500)) {
      return failure(error, what)
    }
  }
  return [msg('settings.backup.backups.errors.reset_unconfirmed')]
}

/**
 * Factory defaults (OPNsense\Core\Api\DefaultsController).
 *
 * DANGER: `reset` POSTs `core/defaults/factory_defaults`. The firewall deletes
 * `/conf/*` (the configuration and its backups), `/var/log/*` and the shell
 * history, and powers off. Only run it after the user has confirmed.
 *
 * The answer is `{ status: "ok" }` once the reset is scheduled: configd runs the
 * script detached, which waits five seconds before it deletes anything, so the
 * answer can still arrive. Upstream ignores what configd says, so "ok" comes even
 * if configd refused. Neither endpoint has a capture; both are written from the
 * PHP.
 */
export const useFactoryDefaultsStore = defineStore('settings/backup-defaults', () => {
  /** The LAN address of the defaults, when the firewall said. */
  const defaultIp = ref<string>()

  /**
   * It only completes the description of the reset, so it never fails loudly: an
   * address that cannot be read is left out.
   */
  async function load() {
    try {
      defaultIp.value = DefaultsSchema.parse(await getJson('/core/defaults/get')).default_ip
    } catch {
      defaultIp.value = undefined
    }
  }

  /** The firewall accepted the reset: it is about to shut down. */
  const isScheduled = ref(false)

  const reset = actionSlice<[]>({
    failed: msg('settings.backup.backups.errors.reset'),
    failure: resetFailure,
    async run() {
      // One reset is enough, whichever card or dialog asks again.
      if (isScheduled.value) return
      const { status, errorMessage } = FactoryDefaultsResultSchema.parse(
        await postJson('/core/defaults/factory_defaults')
      )
      // Upstream answers "failed" to anything but a POST.
      if (status !== 'ok' || errorMessage) return errorMessage ? [text(errorMessage)] : []
      isScheduled.value = true
      // Not `done`: it would be repeated by a second call.
      bus.emit('notify', {
        severity: 'success',
        message: msg('settings.backup.backups.factory.scheduled'),
      })
    },
  })

  return { defaultIp, isScheduled, load, reset }
})
