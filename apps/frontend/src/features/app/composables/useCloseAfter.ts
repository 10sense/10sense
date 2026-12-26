import { onScopeDispose } from 'vue'
import { useRouter, type RouteLocationNormalized } from 'vue-router'
import { drawerSettled, leaveUnasked } from '../leaveGuard'

/**
 * Closes a drawer once an action in it, such as a removal, has succeeded:
 *
 *     const closeAfter = useCloseAfter(settingsPaths.usersUsers)
 *     closeAfter(() => store.removal.run(id))
 *
 * The answer can arrive after the user has left the drawer or opened another
 * record. The action then counts all the same, but the user stays where they are.
 *
 * It closes without asking about unsaved changes: they are saved, or gone with
 * the record.
 */
export function useCloseAfter(closeTo: string) {
  const router = useRouter()

  // A drawer is a route, so leaving it or its record starts a navigation. The
  // start counts, not the end: the next page may still have to be fetched. Until
  // it fails, that is: the user may keep editing instead (`installLeaveGuard`).
  let departures = 0
  let leaving: RouteLocationNormalized | null = null
  /** Those that wait for the navigation under way to end. */
  const ended: (() => void)[] = []
  function settle() {
    leaving = null
    for (const done of ended.splice(0)) done()
  }
  const stops = [
    router.beforeEach((to, from) => {
      // A jump within the page, such as the skip link, leaves the drawer open.
      if (to.path === from.path) settle()
      else leaving = to
    }),
    router.afterEach((to, _from, failure) => {
      // Else another navigation has taken over.
      if (leaving !== to) return
      if (!failure) departures++
      settle()
    }),
    router.onError((_error, to) => {
      if (leaving === to) settle()
    }),
  ]
  onScopeDispose(() => {
    for (const stop of stops) stop()
    departures++
    settle()
  })

  /** `action` tells whether it succeeded; `to` is where to go then, `closeTo` by default. */
  return async function closeAfter(
    action: () => Promise<boolean>,
    to: () => string = () => closeTo
  ): Promise<void> {
    const before = departures
    if (!(await action()) || departures !== before) return
    // The user is on the way out, and is not asked about this drawer's edits:
    // the form is saved now, or gone with its record. If they stay after all,
    // kept by other edits or by a page that fails to load, the drawer closes.
    while (leaving) {
      drawerSettled(leaving)
      await new Promise<void>((resolve) => ended.push(resolve))
    }
    if (departures === before) await leaveUnasked(router, to())
  }
}
