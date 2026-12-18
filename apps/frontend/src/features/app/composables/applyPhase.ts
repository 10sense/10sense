import { computed, shallowRef, watch } from 'vue'
import { useTimeoutFn } from '@vueuse/core'
import {
  usePendingChangesStore,
  type PendingApply,
} from '@/features/app/stores/pendingChangesStore'

/** How long the outcome of an apply stays on show. */
export const RESULT_MS = 5000

/**
 * - idle: nothing pending; no button.
 * - pending: saved, not applied; the button asks to apply.
 * - applying: the apply runs.
 * - success / error: how it went, on show for `RESULT_MS`.
 */
export type Phase = 'idle' | 'pending' | 'applying' | 'success' | 'error'

interface Result {
  slice: PendingApply
  kind: 'success' | 'error'
  /** The latest mark when the apply ended: a success gives way to a later one. */
  markedAt: number
}

/**
 * What the pending-changes button shows: the store's pending changes, and for a
 * while how applying them went. Only an apply that ends while the caller is
 * there counts.
 */
export function useApplyPhase() {
  const store = usePendingChangesStore()
  const result = shallowRef<Result | null>(null)
  const expiry = useTimeoutFn(() => (result.value = null), RESULT_MS, { immediate: false })
  const latestMark = () => Math.max(0, ...store.slices.map((s) => s.markedAt))

  watch(
    () => (store.active?.applying ? store.active : null),
    (now, before) => {
      if (now) result.value = null
      // Still applying: its page was left, it has not ended.
      if (!before || before.applying) return
      const kind = before.error ? 'error' : 'success'
      result.value = { slice: before, kind, markedAt: latestMark() }
      expiry.start()
    },
    { immediate: true, flush: 'sync' }
  )

  const shownResult = computed(() => {
    const last = result.value
    if (!last) return null
    return last.kind === 'error' || latestMark() <= last.markedAt ? last : null
  })

  /** The slice shown: the one applying, else the one whose result is on show. */
  const slice = computed(() =>
    store.active?.applying ? store.active : (shownResult.value?.slice ?? store.active)
  )

  const phase = computed<Phase>(() => {
    if (!slice.value) return 'idle'
    if (slice.value.applying) return 'applying'
    if (shownResult.value) return shownResult.value.kind
    return slice.value.pending ? 'pending' : 'idle'
  })

  /** The changes the slice shown has pending, oldest first. */
  const changes = computed(() => (slice.value && store.notices.get(slice.value)) || [])

  /** Why the last apply failed, or how it went, while that is on show. */
  const outcomeMessage = computed(() => {
    if (phase.value === 'error') return slice.value?.error ?? null
    if (phase.value === 'success') return store.outcome?.message ?? null
    return null
  })

  return { slice, phase, changes, outcomeMessage }
}
