import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useDocumentVisibility, useTimeoutPoll } from '@vueuse/core'

export interface BackgroundPollOptions {
  /** Polls only while this holds (default: always). */
  enabled?: MaybeRefOrGetter<boolean>
  /** Polls also while the tab is hidden, while this holds (default: never). */
  whileHidden?: MaybeRefOrGetter<boolean>
  /** Polls at once, and starts the interval over, when this becomes true. */
  restartWhen?: () => boolean
}

export interface BackgroundPoll {
  /** Polls at once and starts the interval over; nothing while the poll is paused. */
  restart: () => void
}

/**
 * Calls `poll` while the calling component lives: at once, then `interval` ms
 * after each round has finished, so slow rounds never pile up. Paused while
 * the tab is hidden (unless `whileHidden`) or while not `enabled`, and polls at
 * once when that ends.
 */
export function useBackgroundPoll(
  poll: () => Promise<unknown>,
  interval: MaybeRefOrGetter<number>,
  { enabled = true, whileHidden = false, restartWhen = () => false }: BackgroundPollOptions = {}
): BackgroundPoll {
  const visibility = useDocumentVisibility()
  const loop = useTimeoutPoll(
    async () => {
      await poll()
    },
    interval,
    { immediate: false, immediateCallback: true }
  )

  const active = computed(
    () => toValue(enabled) && (visibility.value === 'visible' || toValue(whileHidden))
  )
  /** Asked for by `restart`; one watch with the rest, so what comes together polls once. */
  const restarts = ref(0)
  watch(
    [active, restarts, restartWhen],
    ([on, count, restarting], [, wasCount, wasRestarting]) => {
      if (!on) return loop.pause()
      if (count !== wasCount || (restarting && !wasRestarting)) loop.pause()
      loop.resume()
    },
    { immediate: true }
  )

  return {
    restart: () => {
      restarts.value++
    },
  }
}
