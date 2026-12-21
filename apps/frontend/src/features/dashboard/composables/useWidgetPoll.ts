import { computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDocumentVisibility, useTimeoutPoll } from '@vueuse/core'
import { useAppStore } from '@/features/app/stores/appStore'
import { useDashboardStore } from '../stores/dashboardStore'
import { useResource } from './useResource'

/** Upstream's default widget tick (BaseWidget.tickTimeout). */
export const DEFAULT_TICK_SECONDS = 10

/**
 * One widget's data, loaded at once and then every `seconds` (the widget's
 * upstream tickTimeout) while the dashboard polls: not paused, the page
 * visible and the key accepted. Refresh loads it again at once.
 */
export function useWidgetPoll<T>(load: () => Promise<T>, seconds = DEFAULT_TICK_SECONDS) {
  const store = useDashboardStore()
  const { paused, reloads } = storeToRefs(store)
  const { unauthorized } = storeToRefs(useAppStore())
  const visibility = useDocumentVisibility()
  const resource = useResource(load)

  async function tick() {
    await resource.refresh()
    if (!resource.error.value) store.markUpdated()
  }

  // useTimeoutPoll waits for each round to finish, so slow requests never pile up.
  const poll = useTimeoutPoll(tick, seconds * 1000, { immediate: false, immediateCallback: true })

  const polling = computed(
    () => !paused.value && !unauthorized.value && visibility.value === 'visible'
  )
  watch(polling, (active) => (active ? poll.resume() : poll.pause()), { immediate: true })
  watch(reloads, tick)

  return resource
}
