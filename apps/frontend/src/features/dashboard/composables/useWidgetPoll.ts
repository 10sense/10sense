import { computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDocumentVisibility, useTimeoutPoll } from '@vueuse/core'
import { useAppStore } from '@/features/app/stores/appStore'
import { useDashboardStore } from '../stores/dashboardStore'
import { useResource } from './useResource'

/** Upstream's default widget tick (BaseWidget.tickTimeout). */
export const DEFAULT_TICK_SECONDS = 10

/**
 * Runs `tick` at once and then every `seconds` (the widget's upstream
 * tickTimeout) while the dashboard polls: not paused, the page visible and the
 * key accepted. Refresh runs it again at once. `tick` says whether it
 * succeeded, for the page's "Last updated".
 */
export function useWidgetTick(tick: () => Promise<boolean>, seconds = DEFAULT_TICK_SECONDS) {
  const store = useDashboardStore()
  const { paused, reloads } = storeToRefs(store)
  const { unauthorized } = storeToRefs(useAppStore())
  const visibility = useDocumentVisibility()

  async function run() {
    if (await tick()) store.markUpdated()
  }

  // useTimeoutPoll waits for each round to finish, so slow requests never pile up.
  const poll = useTimeoutPoll(run, seconds * 1000, { immediate: false, immediateCallback: true })

  const polling = computed(
    () => !paused.value && !unauthorized.value && visibility.value === 'visible'
  )
  watch(polling, (active) => (active ? poll.resume() : poll.pause()), { immediate: true })
  watch(reloads, run)
}

/** One widget's own data, loaded by `useWidgetTick`. A failed load keeps the last data. */
export function useWidgetPoll<T>(load: () => Promise<T>, seconds = DEFAULT_TICK_SECONDS) {
  const resource = useResource(load)
  useWidgetTick(async () => {
    await resource.refresh()
    return !resource.error.value
  }, seconds)
  return resource
}

/**
 * A feature store's slice, loaded by `useWidgetTick`: the widget shows what
 * the feature's page shows, and both share one copy. The slice keeps its
 * own error, the firewall's reason included.
 */
export function useSlicePoll(
  slice: { load(): Promise<void>; error: unknown },
  seconds = DEFAULT_TICK_SECONDS
) {
  useWidgetTick(async () => {
    await slice.load()
    return !slice.error
  }, seconds)
}

/**
 * `useSlicePoll` behind a check that the service is on (upstream's
 * `is_enabled` before the list): while it is off, the list is not read.
 */
export function useGatedSlicePoll(
  gate: { load(): Promise<void>; data: boolean | null; error: unknown },
  slice: { load(): Promise<void>; error: unknown },
  seconds = DEFAULT_TICK_SECONDS
) {
  useWidgetTick(async () => {
    await gate.load()
    if (gate.data) await slice.load()
    return !gate.error && (!gate.data || !slice.error)
  }, seconds)
}
