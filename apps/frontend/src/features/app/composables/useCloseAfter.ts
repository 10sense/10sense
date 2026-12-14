import { onScopeDispose } from 'vue'
import { useRouter } from 'vue-router'

/**
 * Closes a drawer once an action in it, such as a removal, has succeeded:
 *
 *     const closeAfter = useCloseAfter(settingsPaths.usersUsers)
 *     closeAfter(() => store.removal.run(id))
 *
 * The answer can arrive after the user has left the drawer or opened another
 * record. The action then counts all the same, but the user stays where they are.
 */
export function useCloseAfter(closeTo: string) {
  const router = useRouter()

  // A drawer is a route, so leaving it or its record starts a navigation. The
  // start counts, not the end: the next page may still have to be fetched.
  let departures = 0
  const stop = router.beforeEach((to, from) => {
    // A jump within the page, such as the skip link, leaves the drawer open.
    if (to.path !== from.path) departures++
  })
  onScopeDispose(() => {
    stop()
    departures++
  })

  /** `action` tells whether it succeeded; `to` is where to go then, `closeTo` by default. */
  return async function closeAfter(
    action: () => Promise<boolean>,
    to: () => string = () => closeTo
  ): Promise<void> {
    const before = departures
    if ((await action()) && departures === before) await router.push(to())
  }
}
