import { onScopeDispose, readonly, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import type { RouteLocationNormalized, RouteLocationRaw, Router } from 'vue-router'

/** A form whose edits a navigation would throw away. */
export interface UnsavedChanges {
  /** The form has unsaved edits. */
  dirty: MaybeRefOrGetter<boolean>
  /**
   * The form is being saved, and waits for the answer where it is: a navigation
   * that would take it away is refused. The answer closes it, or shows why not
   * with the edits still there.
   */
  saving?: MaybeRefOrGetter<boolean>
  /** The form survives this navigation, edits and all: nothing to ask. */
  stays: (to: RouteLocationNormalized, from: RouteLocationNormalized) => boolean
  /**
   * The form is a drawer's: once an action in the drawer has succeeded, it no
   * longer counts for the navigation that leaves it (`drawerSettled`).
   */
  settledWithDrawer?: boolean
}

const forms = new Set<UnsavedChanges>()
const asking = shallowRef(false)
/** Tells the navigation that waits for the user whether it may go on. */
let answer: ((leave: boolean) => void) | null = null
/** The navigation that waits, and the page it leaves. */
let waiting: RouteLocationNormalized | null = null
let waitingFrom: RouteLocationNormalized | null = null
/** Navigations the drawer has no say in any more (`drawerSettled`). */
const settled = new WeakSet<RouteLocationNormalized>()
/** The order navigations started in: one older than the one that waits cannot take its place. */
const started = new WeakMap<RouteLocationNormalized, number>()
let starts = 0
/** Where `leaveUnasked` is going, while it does. */
let unasked: { fullPath: string } | null = null

/** "Discard changes?" is open (`DiscardDialog`). */
export const isAskingToLeave = readonly(asking)

/** The user's answer to "Discard changes?": leave, or keep editing. */
export function answerLeave(leave: boolean): void {
  const reply = answer
  answer = null
  waiting = null
  waitingFrom = null
  // Closed first: the dialog gives the focus back before the page changes.
  asking.value = false
  reply?.(leave)
}

/**
 * Another navigation has taken the place of the one that waits. The router has
 * cancelled that one already and drops it once it may go on. Not refused: the
 * router would put the history back for it, which is the newer one's by now.
 */
const takeOver = () => answerLeave(true)

/** Asks before a navigation throws away this form's edits, while the calling component lives. */
export function useUnsavedChanges(form: UnsavedChanges): void {
  forms.add(form)
  onScopeDispose(() => forms.delete(form))
}

/**
 * Navigates without asking: the edits are saved, or given up on purpose (Cancel).
 * Only this one navigation: another that starts meanwhile asks as usual.
 */
export async function leaveUnasked(router: Router, to: RouteLocationRaw) {
  const mine = { fullPath: router.resolve(to).fullPath }
  unasked = mine
  try {
    return await router.push(to)
  } finally {
    if (unasked === mine) unasked = null
  }
}

const isUnasked = (to: RouteLocationNormalized) =>
  unasked !== null && (to.redirectedFrom ?? to).fullPath === unasked.fullPath

/** The forms this navigation would take away. */
function leaves(to: RouteLocationNormalized, from: RouteLocationNormalized): UnsavedChanges[] {
  const passes =
    to.path === from.path ||
    // Signed out: nothing could be saved any more.
    to.name === 'Login' ||
    isUnasked(to)
  if (passes) return []
  return [...forms].filter(
    (form) => !form.stays(to, from) && !(settled.has(to) && form.settledWithDrawer)
  )
}

/**
 * An action in the drawer succeeded while the user was on the way out by `to`:
 * its edits are saved, or gone with its record. That navigation asks only about
 * what else it would throw away, such as the tab under the drawer.
 */
export function drawerSettled(to: RouteLocationNormalized): void {
  settled.add(to)
  if (waiting !== to || !waitingFrom) return
  if (!leaves(to, waitingFrom).some((form) => toValue(form.dirty))) answerLeave(true)
}

/**
 * One question for the whole app: a navigation that would throw away unsaved
 * edits waits for the user's answer. After the next page's components have
 * loaded, as whether a form stays depends on them.
 */
export function installLeaveGuard(router: Router): void {
  router.beforeEach((to) => void started.set(to, ++starts))
  router.beforeResolve((to, from) => {
    const going = leaves(to, from)
    if (going.some((form) => toValue(form.saving))) return false
    const asks = going.some((form) => toValue(form.dirty))
    if (!asks) {
      // The navigation that still waited is over: this one takes its place.
      takeOver()
      return true
    }
    // The dialog stays open, now about this navigation.
    answer?.(true)
    asking.value = true
    waiting = to
    waitingFrom = from
    return new Promise<boolean>((resolve) => (answer = resolve))
  })
  // Another navigation ended first, without coming by the guard (to where the user
  // already is, or stopped earlier): it has cancelled the one that waits, and the
  // question with it.
  const supersede = (to: RouteLocationNormalized) => {
    if (!waiting || to === waiting) return
    // One that started before, and only ends now: say once its page has loaded.
    const order = started.get(to)
    if (order !== undefined && order < (started.get(waiting) ?? 0)) return
    takeOver()
  }
  router.afterEach(supersede)
  router.onError((_error, to) => supersede(to))
}
