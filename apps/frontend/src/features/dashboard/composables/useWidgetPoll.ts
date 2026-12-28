import { computed, onScopeDispose, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDocumentVisibility, useTimeoutFn } from '@vueuse/core'
import { streamEvents, type GetPath, type PathParams } from '@/lib/api'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useAppStore } from '@/features/app/stores/appStore'
import { useDashboardStore } from '../stores/dashboardStore'
import { useResource } from './useResource'

/** Upstream's default widget tick (BaseWidget.tickTimeout). */
export const DEFAULT_TICK_SECONDS = 10

/**
 * Runs `tick` at once and then every `seconds` (the widget's upstream
 * tickTimeout) while the dashboard polls: not paused, the page visible and the
 * key accepted. A widget that opens on a paused dashboard runs it once, to have
 * something to show. `tick` says whether it succeeded, for the page's "Last
 * updated". Returns what Refresh does: runs it again at once, after a round
 * under way, which may have read the options from before.
 */
export function useWidgetTick(tick: () => Promise<boolean>, seconds = DEFAULT_TICK_SECONDS) {
  const store = useDashboardStore()
  const { paused, reloads } = storeToRefs(store)
  let latest: Promise<void> | null = null

  async function round() {
    if (await tick()) store.markUpdated()
  }
  const run = () => (latest = round())

  const readable = useReadable()
  const active = computed(() => readable.value && !paused.value)
  const poll = useBackgroundPoll(run, seconds * 1000, { enabled: active })
  watch(
    () => readable.value && paused.value,
    (waiting) => {
      if (waiting && !latest) void run()
    },
    { immediate: true }
  )

  function runNow() {
    if (active.value) poll.restart()
    // `restart` does nothing while the dashboard is paused.
    else void (latest ?? Promise.resolve()).finally(run)
  }
  watch(reloads, runNow)
  return runNow
}

/** Whether the firewall may be read now: the page is visible, the key accepted. */
function useReadable() {
  const { unauthorized } = storeToRefs(useAppStore())
  const visibility = useDocumentVisibility()
  return computed(() => !unauthorized.value && visibility.value === 'visible')
}

/** How long a stream that failed or ended waits before it opens again (ms). */
const REOPEN_DELAY = 5000

export interface StreamOptions {
  /** The path's parameters and the query: a change opens the stream anew. */
  request?: () => { params?: PathParams; query?: Record<string, string> }
  /**
   * Called as the stream opens, before its first event: a stream that sends
   * its recent past first (the live log) sends it again each time it opens.
   */
  onOpen?: () => void
  /** The stream may end without an event (a log with nothing to follow); else that is a failure. */
  mayBeEmpty?: boolean
}

/**
 * A server-sent event stream (upstream's `openEventSource`), open while
 * widgets may read (see `useWidgetTick`) and closed otherwise, and when the
 * widget goes: each open one holds one of the firewall's few stream slots.
 * One that fails or ends opens again after a while; Refresh opens it anew.
 * Returns, for the frame, whether it failed last, as when it ended with no
 * event at all (the firewall has no slot left), whether it ended last (a log
 * with nothing to follow ends at once), and whether the dashboard is paused.
 */
export function useWidgetStream(
  path: GetPath,
  onData: (data: string) => void,
  { request = () => ({}), onOpen, mayBeEmpty = false }: StreamOptions = {}
) {
  const store = useDashboardStore()
  const { paused, reloads } = storeToRefs(store)
  const readable = useReadable()
  const active = computed(() => readable.value && !paused.value)
  const failed = ref(false)
  const ended = ref(false)
  let current: AbortController | null = null

  const reopen = useTimeoutFn(() => open(), REOPEN_DELAY, { immediate: false })

  function close() {
    reopen.stop()
    current?.abort()
    current = null
  }

  function open() {
    close()
    if (!active.value) return
    const controller = new AbortController()
    current = controller
    const { params, query } = request()
    onOpen?.()
    let empty = true
    streamEvents(
      path,
      (data) => {
        empty = false
        failed.value = false
        ended.value = false
        store.markUpdated()
        onData(data)
      },
      controller.signal,
      params,
      query
    ).then(
      () => {
        if (controller !== current) return
        ended.value = true
        if (empty) failed.value = !mayBeEmpty
        reopen.start()
      },
      (cause: unknown) => {
        if (controller.signal.aborted || controller !== current) return
        console.error('The stream from the firewall failed', cause)
        failed.value = true
        reopen.start()
      }
    )
  }

  watch(active, (yes) => (yes ? open() : close()), { immediate: true })
  watch(reloads, open)
  watch(
    request,
    () => {
      ended.value = false
      open()
    },
    { deep: true }
  )
  onScopeDispose(close)
  return { failed, ended, paused }
}

/**
 * One widget's own data, loaded by `useWidgetTick`, and again at once by
 * `refresh`. A failed load keeps the last data.
 */
export function useWidgetPoll<T>(load: () => Promise<T>, seconds = DEFAULT_TICK_SECONDS) {
  const resource = useResource(load)
  const refresh = useWidgetTick(async () => {
    await resource.refresh()
    return !resource.error.value
  }, seconds)
  return { data: resource.data, error: resource.error, refresh }
}

/**
 * A feature store's slice, loaded by `useWidgetTick`: the widget shows what
 * the feature's page shows, and both share one copy. The slice keeps its
 * own error, the firewall's reason included.
 */
export function useSlicePoll(
  slice: { loadQuietly(): Promise<void>; error: unknown },
  seconds = DEFAULT_TICK_SECONDS
) {
  useWidgetTick(async () => {
    await slice.loadQuietly()
    return !slice.error
  }, seconds)
}

/**
 * `useSlicePoll` behind a check that the service is on (upstream's
 * `is_enabled` before the list): while it is off, the list is not read.
 */
export function useGatedSlicePoll(
  gate: { loadQuietly(): Promise<void>; data: boolean | null; error: unknown },
  slice: { loadQuietly(): Promise<void>; error: unknown },
  seconds = DEFAULT_TICK_SECONDS
) {
  useWidgetTick(async () => {
    await gate.loadQuietly()
    if (gate.data) await slice.loadQuietly()
    return !gate.error && (!gate.data || !slice.error)
  }, seconds)
}
