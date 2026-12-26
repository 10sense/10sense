import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Message } from '@shared/i18n/message'
import { saysDenied } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'

/** An outage is on: the app shell's overlay explains it, so no toast says it again. */
let outage = false
bus.on('api:unreachable', () => (outage = true))
bus.on('api:restored', () => (outage = false))
/** The plugin is missing: its overlay explains it until the reload (lib/api). */
let pluginMissing = false
bus.on('plugin:missing', () => (pluginMissing = true))

/**
 * What a page or drawer does with a failed load: an error toast when it fails,
 * and `retry` once the firewall answers again after an outage.
 *
 * Reads that fail on the way to the firewall never get here: they wait for it
 * under the app shell's overlay (lib/apiOutage). What gets here is the
 * firewall's own failure (an error message, an answer the schema rejects). A
 * missing privilege is no toast: the caller shows a `DeniedNotice` in its place.
 */
export function useLoadFailure(
  error: MaybeRefOrGetter<Message[] | null | undefined>,
  retry?: () => unknown
) {
  // Once per failure, not per failed poll.
  watch(
    () => {
      const message = toValue(error)
      return message && !saysDenied(message) ? message : null
    },
    (failed, before) => {
      if (!failed || before || outage || pluginMissing) return
      bus.emit('notify', { severity: 'danger', message: failed })
    },
    { immediate: true }
  )

  function onRestored() {
    if (toValue(error)) void retry?.()
  }
  bus.on('api:restored', onRestored)
  onScopeDispose(() => bus.off('api:restored', onRestored))
}
