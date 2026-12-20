import { computed, watch } from 'vue'
import { useDocumentVisibility, useTimeoutPoll } from '@vueuse/core'
import { HEALTH_INTERVAL, REBOOT_INTERVAL, useHealthStore } from '../stores/healthStore'

/**
 * Polls the firewall's health (see useHealthStore) while the calling component
 * lives: every 30 seconds, every 2.5 seconds while a reboot is pending. Paused
 * while the tab is hidden, unless a reboot is pending. The app shell calls it
 * once, in single-firewall builds only.
 */
export function useHealthcheck(): void {
  const health = useHealthStore()
  const visibility = useDocumentVisibility()

  // useTimeoutPoll waits for each round to finish, so slow polls never pile up.
  const poll = useTimeoutPoll(
    () => health.poll(),
    () => (health.rebootPending ? REBOOT_INTERVAL : HEALTH_INTERVAL),
    { immediate: false, immediateCallback: true }
  )

  const active = computed(() => visibility.value === 'visible' || health.rebootPending)
  watch(
    [active, () => health.rebootPending],
    ([on, pending], [, wasPending]) => {
      if (!on) return poll.pause()
      // A new reboot is followed at once, not after the 30 seconds under way.
      if (pending && !wasPending) poll.pause()
      poll.resume()
    },
    { immediate: true }
  )
}
