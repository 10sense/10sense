import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Message } from '@shared/i18n/message'
import { saysDenied } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'

/** An outage is on: the app shell's overlay explains it, so no toast says it again. */
const outage = shallowRef(false)
bus.on('api:unreachable', () => (outage.value = true))
bus.on('api:restored', () => (outage.value = false))
/** The plugin is missing: its overlay explains it until the reload (lib/api). */
const pluginMissing = shallowRef(false)
bus.on('plugin:missing', () => (pluginMissing.value = true))

/**
 * The app shell explains why loads fail (an outage, a missing plugin): nothing
 * says a failed load again then, neither a toast nor a notice in its place.
 */
export const loadFailuresExplained = computed(() => outage.value || pluginMissing.value)

/**
 * What a page or drawer does with a failed load: an error toast when it fails,
 * and `retry` once the firewall answers again after an outage. `toast: false`
 * for what shows the failure itself, where it happened (`LoadError`).
 *
 * Reads that fail on the way to the firewall never get here: they wait for it
 * under the app shell's overlay (lib/apiOutage). What gets here is the
 * firewall's own failure (an error message, an answer the schema rejects). A
 * missing privilege is no toast: the caller shows a `DeniedNotice` in its place.
 */
export function useLoadFailure(
  error: MaybeRefOrGetter<Message[] | null | undefined>,
  retry?: () => unknown,
  { toast = true }: { toast?: boolean } = {}
) {
  // Once per failure, not per failed poll.
  if (toast) {
    watch(
      () => {
        const message = toValue(error)
        return message && !saysDenied(message) ? message : null
      },
      (failed, before) => {
        if (!failed || before || loadFailuresExplained.value) return
        bus.emit('notify', { severity: 'danger', message: failed })
      },
      { immediate: true }
    )
  }

  function onRestored() {
    if (toValue(error)) void retry?.()
  }
  bus.on('api:restored', onRestored)
  onScopeDispose(() => bus.off('api:restored', onRestored))
}
