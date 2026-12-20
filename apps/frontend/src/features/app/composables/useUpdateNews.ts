import { onScopeDispose, watch } from 'vue'
import { bus } from '@/lib/bus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useHealthStore } from '../stores/healthStore'
import { UPDATE_NEWS_INTERVAL, useUpdateNewsStore } from '../stores/updateNewsStore'
import { useBackgroundPoll } from './useBackgroundPoll'

/**
 * Polls the firewall's update status (see useUpdateNewsStore) while the calling
 * component lives: at once, then every 15 minutes. Paused while the tab is
 * hidden and while the health module finds the firewall away: unreachable,
 * booting, or about to reboot. Reads again when that ends, when the firewall is
 * back after a reboot (`instance:up`), and when a firmware job ends, as an
 * update or a check changes what there is to install. The app shell calls it
 * once, in single-firewall builds only.
 */
export function useUpdateNews(): void {
  const news = useUpdateNewsStore()
  const health = useHealthStore()
  const job = useFirmwareJobStore()

  const { restart } = useBackgroundPoll(() => news.poll(), UPDATE_NEWS_INTERVAL, {
    enabled: () =>
      health.isReachable !== false && health.isSystemBooted !== false && !health.rebootPending,
  })

  bus.on('instance:up', restart)
  onScopeDispose(() => bus.off('instance:up', restart))
  watch(
    () => job.busy,
    (busy, was) => {
      if (was && !busy) restart()
    }
  )
}
