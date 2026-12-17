import { computed, effectScope, nextTick, onBeforeUnmount, reactive, toRaw, watch } from 'vue'
import type { Notification, PendingNotice } from '@/lib/bus'
import type { ApplySlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'

/** What the pending-changes button needs of an apply slice. */
export type PendingApply = Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'marks' | 'apply'>

/** How long the outcome of an apply stays on show. */
export const RESULT_MS = 5000

/**
 * - idle: nothing pending; no button.
 * - pending: saved, not applied; the button asks to apply.
 * - applying: the apply runs.
 * - success / error: how it went, on show for `RESULT_MS`.
 */
export type Phase = 'idle' | 'pending' | 'applying' | 'success' | 'error'
type Event = 'marked' | 'settled' | 'started' | 'succeeded' | 'failed' | 'expired'

/** What is not listed leaves the phase as it is. */
const transitions: Record<Phase, Partial<Record<Event, Phase>>> = {
  idle: { marked: 'pending', started: 'applying' },
  pending: { settled: 'idle', started: 'applying' },
  // Changes marked meanwhile wait: `expired` goes back to pending for them.
  applying: { succeeded: 'success', failed: 'error' },
  success: { marked: 'pending', started: 'applying', expired: 'pending' },
  // After a failure the changes are still pending: back to asking, to retry.
  error: { started: 'applying', expired: 'pending' },
}

/**
 * The apply slices that the pages of one section offer, e.g. every tab of
 * Unbound. They are kept from tab to tab, also through a tab that has none;
 * a page of another section replaces them.
 */
const registry = reactive({
  /** The section, e.g. `services:unbound`. */
  scope: null as string | null,
  slices: [] as PendingApply[],
  /** The scopes of the page frames on screen. */
  frames: [] as string[],
  /**
   * The tab on screen, which offered last: its slice, if it has one, and a
   * token of its own (two tabs may offer one slice).
   */
  shown: null as { slice: PendingApply | null; owner: symbol } | null,
})

/**
 * The pending changes of the section on screen, shared by the button of
 * every page frame, so that it keeps its state from tab to tab.
 */
export const pendingChanges = reactive({
  phase: 'idle' as Phase,
  /** The slice shown: of the section's, the one applying, else one pending. */
  active: null as PendingApply | null,
  /**
   * The changes saved since the last successful apply, by apply slice, e.g.
   * "Saved the route.": what an apply of that slice applies.
   */
  notices: new Map<PendingApply, Notification[]>(),
  /** How applying went, as the store says it, e.g. "Unbound changes applied." */
  outcome: null as Notification | null,
})

let timer: ReturnType<typeof setTimeout> | undefined
/** How many changes were listed when the apply started: what it applies. */
let applied = 0
let started = false
/** Where the state machine's watchers live: they outlive the pages. */
const machine = effectScope(true)
/** The slice the last save marked: its message goes to its list, not the one shown. */
let lastMarked: PendingApply | null = null
const watched = new WeakSet<PendingApply>()

function send(event: Event) {
  let to = transitions[pendingChanges.phase][event]
  if (!to) return
  // Nothing is left to apply, e.g. it was settled meanwhile.
  if (to === 'pending' && !pendingChanges.active?.pending) to = 'idle'
  pendingChanges.phase = to
  const key = pendingChanges.active && toRaw(pendingChanges.active)
  if (to === 'applying') {
    pendingChanges.outcome = null
    applied = key ? (pendingChanges.notices.get(key)?.length ?? 0) : 0
  }
  // Applied: what was saved before it started is no longer pending; what was
  // saved meanwhile is. Settled by something else: nothing is.
  if (key && to === 'success') {
    pendingChanges.notices.set(key, (pendingChanges.notices.get(key) ?? []).slice(applied))
  }
  if (key && to === 'idle') pendingChanges.notices.delete(key)
  clearTimeout(timer)
  if (to === 'success' || to === 'error') timer = setTimeout(() => send('expired'), RESULT_MS)
}

/** Starts the state machine, once: it outlives the pages. */
function start() {
  if (started) return
  started = true
  // Synchronous: the phase follows the slices as they change, not a render later.
  machine.run(() => {
    const slices = computed(() =>
      registry.scope !== null && registry.frames.includes(registry.scope) ? registry.slices : []
    )
    watch(
      // Also when the tab on screen changes.
      () => ({ all: slices.value, own: registry.shown?.slice ?? null }),
      ({ all, own }) => {
        // The tab on screen first: its changes are the ones just saved.
        const onScreen = own && all.includes(own) && own.pending ? own : undefined
        const busy = all.find((s) => s.applying) ?? onScreen ?? all.find((s) => s.pending)
        if (busy) pendingChanges.active = busy
        else if (pendingChanges.active && !all.includes(pendingChanges.active)) {
          pendingChanges.active = null
        }
      },
      { deep: true, immediate: true, flush: 'sync' }
    )
    watch(
      () => !!pendingChanges.active?.pending,
      (pending) => send(pending ? 'marked' : 'settled'),
      { immediate: true, flush: 'sync' }
    )
    watch(
      () => !!pendingChanges.active?.applying,
      (applying, was) => {
        if (applying) send('started')
        else if (was) send(pendingChanges.active?.error ? 'failed' : 'succeeded')
      },
      { flush: 'sync' }
    )
  })
}

/**
 * Pushes a notification about the pending changes into the store: a save, to
 * the list of what the next apply applies; how an apply went, for its outcome.
 * Returns false when nothing is pending, so that it can be a toast instead.
 */
export async function pushPendingNotice({ kind, notification }: PendingNotice): Promise<boolean> {
  // The notification comes with the change that marks the slice: let that settle.
  await nextTick()
  const { phase, active } = pendingChanges
  if (phase === 'idle' || !active) return false
  // How applying went comes while it still runs: held until the outcome shows.
  if (kind === 'outcome') pendingChanges.outcome = notification
  else {
    // The section may have several, e.g. Unbound's records and blocklists.
    const target = lastMarked?.pending ? lastMarked : toRaw(active)
    lastMarked = null
    const key = target
    // Unique: the same change saved again moves to the end, as the latest.
    const same = JSON.stringify(notification.message)
    const listed = pendingChanges.notices.get(key) ?? []
    const index = listed.findIndex((n) => JSON.stringify(n.message) === same)
    // Saved again while an apply runs: no longer among what it applies.
    if (index >= 0 && phase === 'applying' && key === toRaw(active) && index < applied) applied--
    const rest = index >= 0 ? listed.filter((_, i) => i !== index) : listed
    pendingChanges.notices.set(key, [...rest, notification])
  }
  return true
}

/** The changes saved since the last successful apply of the slice shown, oldest first. */
export function pendingNotices(): Notification[] {
  const { active, notices } = pendingChanges
  return active ? (notices.get(toRaw(active)) ?? []) : []
}

/** Why the last apply failed, or how it went, while that is on show. */
export function pendingOutcome(): Message | Message[] | null {
  const { phase, active, outcome } = pendingChanges
  if (phase === 'error') return active?.error ?? null
  if (phase === 'success') return outcome?.message ?? null
  return null
}

/** Keeps `lastMarked`, from the slice's first offer on. */
function watchMarks(slice: PendingApply) {
  const raw = toRaw(slice)
  if (watched.has(raw)) return
  watched.add(raw)
  machine.run(() =>
    watch(
      () => slice.marks,
      () => (lastMarked = raw),
      { flush: 'sync' }
    )
  )
}

/**
 * For the frame of a page: offers its apply slice, if it has one, while it is
 * mounted. Called in `setup`, so that the tab that comes in registers in the
 * same render as the one that goes.
 */
export function offerPendingChanges(scope: string, apply: () => PendingApply | undefined) {
  start()
  if (registry.scope !== scope) {
    registry.scope = scope
    registry.slices = []
  }
  registry.frames.push(scope)
  const owner = Symbol(scope)
  onBeforeUnmount(() => {
    // Gone, unless the tab that comes in has taken its place already.
    if (registry.shown?.owner === owner) registry.shown = null
    // After the render: the tab that comes in has registered by then, so the
    // section is not without a page in between.
    void nextTick(() => {
      const index = registry.frames.indexOf(scope)
      if (index >= 0) registry.frames.splice(index, 1)
      // Forget the section once none of its pages is on screen.
      if (registry.scope === scope && !registry.frames.includes(scope)) {
        registry.scope = null
        registry.slices = []
      }
    })
  })
  watch(
    apply,
    (slice) => {
      if (registry.scope !== scope) return
      registry.shown = { slice: slice ?? null, owner }
      if (slice && !registry.slices.includes(slice)) {
        registry.slices.push(slice)
        watchMarks(slice)
      }
    },
    { immediate: true }
  )
}

/** For tests: back to nothing pending. */
export function resetPendingChanges() {
  clearTimeout(timer)
  lastMarked = null
  registry.scope = null
  registry.slices = []
  registry.frames = []
  registry.shown = null
  pendingChanges.notices.clear()
  Object.assign(pendingChanges, { phase: 'idle', active: null, outcome: null })
}
