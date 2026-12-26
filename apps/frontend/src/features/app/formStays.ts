import type { RouteLocationNormalized } from 'vue-router'
import { isSame } from './composables/isSame'
import type { UnsavedChanges } from './leaveGuard'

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
