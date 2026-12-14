import { START_LOCATION, type RouteLocationRaw, type Router } from 'vue-router'
import { bus } from '@/lib/bus'
import { useSessionStore } from '@/store/sessionStore'

/** The login page, returning to `path` afterwards. */
const loginFor = (path: string): RouteLocationRaw =>
  path === '/' ? { name: 'Login' } : { name: 'Login', query: { redirect: path } }

/**
 * Plugin mode: every page but the login page needs the firewall's login session.
 * While a password change is required the firewall refuses everything else, and
 * the login page links to where to change it.
 */
export function installSessionGuard(router: Router): void {
  router.beforeEach(async (to) => {
    if (to.name === 'Login') return true
    const session = useSessionStore()
    try {
      const status = await session.ensure()
      if (status === 'signedOut' || session.passwordChangeRequired) return loginFor(to.fullPath)
    } catch (error) {
      // The firewall does not answer as expected: the page reports it when it loads.
      console.error('Could not check the login session', error)
    }
    return true
  })

  bus.on('session:lost', () => {
    const route = router.currentRoute.value
    // During the first navigation the guard above decides.
    if (route !== START_LOCATION && route.name !== 'Login')
      void router.push(loginFor(route.fullPath))
  })
}
