import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useConnectionStore } from '../stores/connectionStore'

/**
 * While `active`, the firewall is expected to be down (a reboot that the caller
 * shows itself), so the app shell does not show it as lost. Ends with the
 * calling component, so that a view left mid-reboot cannot hide an outage for good.
 */
export function useExpectedDowntime(active: MaybeRefOrGetter<boolean>): void {
  const connection = useConnectionStore()
  let release: (() => void) | undefined

  function end() {
    release?.()
    release = undefined
  }

  watch(
    () => toValue(active),
    (on) => {
      if (on) release ??= connection.expectDowntime()
      else end()
    },
    { immediate: true }
  )
  onScopeDispose(end)
}
