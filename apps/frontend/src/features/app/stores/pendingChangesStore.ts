import { computed, getCurrentScope, nextTick, ref, shallowReactive, shallowRef, watch } from 'vue'
import type { ShallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { Notification, PendingNotice } from '@/lib/bus'
import type { ApplySlice } from '@/store/slices'

/** What the pending-changes button needs of an apply slice. */
export type PendingApply = Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'markedAt' | 'apply'>

/** The page on screen, as far as applying goes (see `usePendingSection`). */
export interface PendingSection {
  /** The slices its tabs have offered, e.g. every tab of Unbound seen so far. */
  slices: ShallowRef<PendingApply[]>
  /** What the tab on screen offers. */
  shown: ShallowRef<(() => PendingApply | undefined) | null>
}

/** The pending changes of the page on screen. */
export const usePendingChangesStore = defineStore('app/pending-changes', () => {
  const section = shallowRef<PendingSection | null>(null)
  /**
   * The changes saved since the last successful apply, by apply slice, e.g.
   * "Saved the route.": what an apply of that slice applies.
   */
  const notices = shallowReactive(new Map<PendingApply, Notification[]>())
  /** How applying went, as the slice says it, e.g. "Unbound changes applied." */
  const outcome = ref<Notification | null>(null)

  /** The slices of the page on screen. */
  const slices = computed(() => section.value?.slices.value ?? [])

  /** The slice to apply: the one applying, else one pending, the tab on screen first. */
  const active = computed(() => {
    const onScreen = section.value?.shown.value?.()
    return (
      slices.value.find((s) => s.applying) ??
      (onScreen?.pending ? onScreen : slices.value.find((s) => s.pending)) ??
      null
    )
  })

  // The watchers of the slices are the store's: they outlive the pages, so that
  // an apply that ends on another page still updates what is listed.
  const scope = getCurrentScope()!
  const tracked = new WeakSet<PendingApply>()

  function track(slice: PendingApply) {
    if (tracked.has(slice)) return
    tracked.add(slice)
    /** What was listed when the apply started: what it applies. */
    let applied = new Set<Notification>()
    scope.run(() => {
      watch(
        () => slice.applying,
        (applying, was) => {
          if (applying) {
            applied = new Set(notices.get(slice))
            outcome.value = null
          } else if (was && !slice.error) {
            // What was saved while it ran is still pending.
            const listed = notices.get(slice) ?? []
            notices.set(
              slice,
              listed.filter((n) => !applied.has(n))
            )
          }
        },
        { immediate: true, flush: 'sync' }
      )
      // Settled by something else, e.g. a settings save: nothing of it is pending.
      watch(
        () => slice.pending,
        (pending) => {
          if (!pending && !slice.applying) notices.delete(slice)
        },
        { flush: 'sync' }
      )
    })
  }

  /** A page comes on screen: it replaces the one before. */
  function open(): PendingSection {
    const opened = { slices: shallowRef<PendingApply[]>([]), shown: shallowRef(null) }
    section.value = opened
    return opened
  }

  function close(closed: PendingSection) {
    if (section.value === closed) section.value = null
  }

  function offer(to: PendingSection, slice: PendingApply) {
    track(slice)
    if (!to.slices.value.includes(slice)) to.slices.value = [...to.slices.value, slice]
  }

  /**
   * Takes a notification about the pending changes: a save, for the list of
   * what the next apply applies; how an apply went, for its outcome. Returns
   * false when nothing here is about it, so that it can be a toast instead.
   */
  async function push({ kind, notification }: PendingNotice): Promise<boolean> {
    // How applying went comes while it still runs.
    if (kind === 'outcome') {
      if (!active.value?.applying) return false
      outcome.value = notification
      return true
    }
    // The notification comes with the change that marks the slice: let that settle.
    await nextTick()
    // The page may have several, e.g. Unbound's records and blocklists: the one
    // marked last is the one just saved.
    const [first, ...rest] = [active.value, ...slices.value].filter(
      (s): s is PendingApply => !!s?.pending
    )
    if (!first) return false
    const target = rest.reduce((latest, s) => (s.markedAt > latest.markedAt ? s : latest), first)
    // Unique: the same change saved again moves to the end, as the latest.
    const same = JSON.stringify(notification.message)
    const others = (notices.get(target) ?? []).filter((n) => JSON.stringify(n.message) !== same)
    notices.set(target, [...others, notification])
    return true
  }

  return { section, notices, outcome, slices, active, open, close, offer, push }
})
