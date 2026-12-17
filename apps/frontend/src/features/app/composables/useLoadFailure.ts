import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { msg, type Message } from '@shared/i18n/message'
import { bus } from '@/lib/bus'

/** An outage is on: the app shell's overlay explains it, so no toast says it again. */
let outage = false
bus.on('api:unreachable', () => (outage = true))
bus.on('api:restored', () => (outage = false))

/**
 * What a page or drawer does with a failed load: an error toast with a Retry
 * button when it fails, and `retry` once the firewall answers again after an
 * outage.
 *
 * Reads that fail on the way to the firewall never get here: they wait for it
 * under the app shell's overlay (lib/apiRetry). What gets here is the
 * firewall's own refusal (a missing privilege, an error message, an answer the
 * schema rejects), or a POST load that got no answer.
 */
export function useLoadFailure(
  error: MaybeRefOrGetter<Message[] | null | undefined>,
  retry?: () => unknown
) {
  // Once per failure, not per failed poll.
  watch(
    () => toValue(error) ?? null,
    (failed, before) => {
      if (!failed || before || outage) return
      bus.emit('notify', {
        severity: 'danger',
        message: failed,
        ...(retry ? { action: { label: msg('common.retry'), run: retry } } : {}),
      })
    },
    { immediate: true }
  )

  function onRestored() {
    if (toValue(error)) void retry?.()
  }
  bus.on('api:restored', onRestored)
  onScopeDispose(() => bus.off('api:restored', onRestored))
}
