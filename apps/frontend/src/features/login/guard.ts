import { START_LOCATION, type Router } from 'vue-router'
import { bus } from '@/lib/bus'
import { pageAccess } from '@/features/app/access'
import { isPathUnder } from '@/features/app/sections'
import { useAuthStore } from '@/features/app/stores/authStore'
import { reloadTo } from '@/lib/reload'
import { useSessionStore } from '@/store/sessionStore'

/**
 * Plugin mode: every page but the login page needs the firewall's login session.
 * While a password change is required the firewall refuses everything else, and
 * the login page asks for the new password. A signed-in user has no business
 * there otherwise.
 *
 * A page without access stays: the shell says so in its place (AppShellLayout). But
 * the address of a section or a page of tabs, which leads to its first page or is it,
 * leads to the first one the user can open.
 */
export function installSessionGuard(router: Router): void {
  router.beforeEach(async (to) => {
    const session = useSessionStore()
    try {
      if (to.name === 'Login') {
        // Asks again, unless signed out is what it just said.
        const status = session.status === 'signedOut' ? session.status : await session.refresh()
        return status === 'signedIn' && !session.passwordChangeRequired
          ? { name: 'Dashboard' }
          : true
      }
      const status = await session.ensure()
      if (status === 'signedOut' || session.passwordChangeRequired) return { name: 'Login' }
      const access = pageAccess(router)
      const asked = to.redirectedFrom?.path ?? to.path
      if (!access.allows(to) && asked !== '/' && isPathUnder(to.path, asked)) {
        return access.firstPage(asked) ?? true
      }
    } catch (error) {
      // The firewall does not answer as expected: the page reports it when it loads.
      console.error('Could not check the login session', error)
    }
    return true
  })

  bus.on('session:started', () => {
    void router.push({ name: 'Dashboard' }).finally(() => useAuthStore().arrived())
  })

  bus.on('session:lost', () => {
    const route = router.currentRoute.value
    // During the first navigation the guard above decides.
    if (route === START_LOCATION) return
    // Lost on the login page: during a required password change, whose form goes.
    if (route.name === 'Login') useAuthStore().expired()
    // A new page, so nothing this user read stays for whoever logs in next.
    else reloadTo('/login?expired')
  })
}
