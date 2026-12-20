import { HEALTH_INTERVAL, REBOOT_INTERVAL, useHealthStore } from '../stores/healthStore'
import { useBackgroundPoll } from './useBackgroundPoll'

/**
 * Polls the firewall's health (see useHealthStore) while the calling component
 * lives: every 30 seconds, every 2.5 seconds while a reboot is pending. Paused
 * while the tab is hidden, unless a reboot is pending. The app shell calls it
 * once, in single-firewall builds only.
 */
export function useHealthcheck(): void {
  const health = useHealthStore()
  useBackgroundPoll(
    () => health.poll(),
    () => (health.rebootPending ? REBOOT_INTERVAL : HEALTH_INTERVAL),
    {
      whileHidden: () => health.rebootPending,
      // A new reboot is followed at once, not after the 30 seconds under way.
      restartWhen: () => health.rebootPending,
    }
  )
}
