import { onScopeDispose, readonly, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import type { RouteLocationNormalized, RouteLocationRaw, Router } from 'vue-router'
import { isSame } from './composables/isSame'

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
/** Those that waited and have their answer: they end after the next may have asked. */
const answered = new WeakSet<RouteLocationNormalized>()
/** Where `leaveUnasked` is going, while it does. */
let unasked: { fullPath: string } | null = null

/** "Discard changes?" is open (`DiscardDialog`). */
export const isAskingToLeave = readonly(asking)

/** The user's answer to "Discard changes?": leave, or keep editing. */
export function answerLeave(leave: boolean): void {
  const reply = answer
  answer = null
  if (waiting) answered.add(waiting)
  waiting = null
  // Closed first: the dialog gives the focus back before the page changes.
  asking.value = false
  reply?.(leave)
}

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
    (form) => !form.stays(to, from) && !(settled.has(to) && form.stays === keepsDrawer)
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
  router.beforeResolve((to, from) => {
    const going = leaves(to, from)
    if (going.some((form) => toValue(form.saving))) return false
    const asks = going.some((form) => toValue(form.dirty))
    if (!asks) {
      // The navigation that still waited is over: this one takes its place.
      answerLeave(false)
      return true
    }
    // The dialog stays open, now about this navigation.
    answer?.(false)
    if (waiting) answered.add(waiting)
    asking.value = true
    waiting = to
    waitingFrom = from
    return new Promise<boolean>((resolve) => (answer = resolve))
  })
  // Another navigation ended first, without coming by the guard (to where the user
  // already is, or stopped earlier): it has cancelled the one that waits, and the
  // question with it.
  const supersede = (to: RouteLocationNormalized) => {
    if (waiting && to !== waiting && !answered.has(to)) answerLeave(false)
  }
  router.afterEach(supersede)
  router.onError((_error, to) => supersede(to))
}

const isSameRecord = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  Object.keys({ ...a, ...b }).every((key) => isSame(a[key], b[key]))

/** The drawer over a page: a view of the innermost route. */
const drawerOf = (route: RouteLocationNormalized) => route.matched.at(-1)?.components?.detail

/**
 * A drawer's form stays only for the same record, on the same page. The drawer of
 * another record is the same component, which then loads that one over the edits.
 */
export const keepsDrawer: UnsavedChanges['stays'] = (to, from) =>
  drawerOf(to) === drawerOf(from) &&
  to.matched.at(-2) === from.matched.at(-2) &&
  isSameRecord(to.params, from.params)

/** The props a route gives its tab, as `RouterView` reads them. */
function tabProps(route: RouteLocationNormalized): Record<string, unknown> {
  const props = route.matched.at(-1)?.props.default
  if (typeof props === 'function') return props(route)
  if (props === true) return route.params
  return typeof props === 'object' ? props : {}
}

/**
 * A tab's form stays while the tab does: a drawer over it is another route with
 * the same components, from the page's frame down to the tab. Tabs that share a
 * component (Firewall: Settings) differ in its props.
 */
export const keepsTab: UnsavedChanges['stays'] = (to, from) =>
  to.matched.length === from.matched.length &&
  to.matched.every(
    ({ components }, depth) => components?.default === from.matched[depth]?.components?.default
  ) &&
  isSameRecord(tabProps(to), tabProps(from))
