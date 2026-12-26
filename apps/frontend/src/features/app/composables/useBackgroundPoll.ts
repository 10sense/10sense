import { computed, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useDocumentVisibility, useTimeoutFn } from '@vueuse/core'

export interface BackgroundPollOptions {
  /** Polls only while this holds (default: always). */
  enabled?: MaybeRefOrGetter<boolean>
  /** Polls also while the tab is hidden, while this holds (default: never). */
  whileHidden?: MaybeRefOrGetter<boolean>
  /**
   * Counts the interval from the start of a round, not from its end, for a
   * steady rate of samples; a round that takes longer is followed at once.
   */
  fromStart?: boolean
  /** Polls at once, and starts the interval over, when this becomes true. */
  restartWhen?: () => boolean
}

export interface BackgroundPoll {
  /**
   * Polls at once (after a round under way, which may have read the state from
   * before) and starts the interval over; nothing while the poll is paused.
   */
  restart: () => void
}

/**
 * Calls `poll` while the calling component lives: at once, then `interval` ms
 * after each round has finished (or has started, with `fromStart`), so slow
 * rounds never pile up. Paused while
 * the tab is hidden (unless `whileHidden`) or while not `enabled`, and polls at
 * once when that ends, unless a round from before is still under way.
 *
 * Not on VueUse's `useTimeoutPoll`: that one does not wait for the call it makes
 * on `resume`, so the next one can overlap it.
 */
export function useBackgroundPoll(
  poll: () => Promise<unknown>,
  interval: MaybeRefOrGetter<number>,
  {
    enabled = true,
    whileHidden = false,
    fromStart = false,
    restartWhen = () => false,
  }: BackgroundPollOptions = {}
): BackgroundPoll {
  const visibility = useDocumentVisibility()
  /** When the last call of `poll` started. */
  let startedAt = 0
  // Read each time the timer starts.
  const wait = () =>
    fromStart ? Math.max(0, startedAt + toValue(interval) - Date.now()) : toValue(interval)
  const { start, stop } = useTimeoutFn(() => void round(), wait, { immediate: false })

  let polling = false
  let running = false
  /** Restarted while a round runs: another one follows it at once. */
  let again = false

  async function round() {
    stop()
    if (running) return
    running = true
    try {
      do {
        again = false
        startedAt = Date.now()
        await poll()
      } while (again && polling)
    } finally {
      running = false
      if (polling) start()
    }
  }

  const active = computed(
    () => toValue(enabled) && (visibility.value === 'visible' || toValue(whileHidden))
  )
  /** Asked for by `restart`; one watch with the rest, so what comes together polls once. */
  const restarts = ref(0)
  watch(
    [active, restarts, restartWhen],
    ([on, count, restarting], [, wasCount, wasRestarting]) => {
      const wasPolling = polling
      polling = on
      if (!on) return stop()
      const restarted = count !== wasCount || (restarting && !wasRestarting)
      if (restarted) again = true
      if (restarted || !wasPolling) void round()
    },
    { immediate: true }
  )
  onScopeDispose(() => (polling = false))

  return {
    restart: () => {
      restarts.value++
    },
  }
}
