import { onScopeDispose, watch } from 'vue'
import { bus } from '@/lib/bus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useSessionStore } from '@/store/sessionStore'
import { useHealthStore } from '../stores/healthStore'
import {
  UPDATE_AVAILABILITY_INTERVAL,
  useUpdateAvailabilityStore,
} from '../stores/updateAvailabilityStore'
import { useBackgroundPoll } from './useBackgroundPoll'

/**
 * Polls the firewall's update status (see useUpdateAvailabilityStore) while the calling
 * component lives: at once, then every 15 minutes. Paused while the tab is
 * hidden, for a user who may not read it, and while the health module finds the firewall away: unreachable,
 * booting, or about to reboot. Reads again when that ends, when the firewall is
 * back after a reboot (`instance:up`), and when a firmware job ends, as an
 * update or a check changes what there is to install, unless the Updates
 * page's store reads it then (the store takes that answer). The app shell calls it
 * once, in single-firewall builds only.
 */
export function useUpdateAvailability(): void {
  const store = useUpdateAvailabilityStore()
  const health = useHealthStore()
  const job = useFirmwareJobStore()
  const session = useSessionStore()

  const { restart } = useBackgroundPoll(() => store.poll(), UPDATE_AVAILABILITY_INTERVAL, {
    enabled: () =>
      session.can('/api/core/firmware/status') &&
      health.isReachable !== false &&
      health.isSystemBooted !== false &&
      !health.rebootPending,
  })

  bus.on('instance:up', restart)
  onScopeDispose(() => bus.off('instance:up', restart))
  watch(
    () => job.busy,
    (busy, was) => {
      // The Updates page's store reads it then, and this store takes its answer.
      if (was && !busy && !store.pageTracks()) restart()
    }
  )
}
