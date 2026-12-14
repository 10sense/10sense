import { START_LOCATION, type Router } from 'vue-router'
import { bus } from '@/lib/bus'
import { useInstanceStore } from '@/store/instanceStore'
import { instancesPath } from './paths'

const managing = (path: string) => path === instancesPath || path.startsWith(`${instancesPath}/`)

/**
 * Multi-admin: every other page shows a firewall's data, so without a selected
 * one they lead to the instance list.
 */
export function installInstanceGuard(router: Router): void {
  router.beforeEach(async (to) => {
    const instances = useInstanceStore()
    // Notices a selection that was removed or disabled since the last visit.
    await instances.ensureLoaded()
    return instances.currentId || managing(to.path) ? true : instancesPath
  })

  bus.on('instance:lost', () => {
    const route = router.currentRoute.value
    // During the first navigation the guard above decides; pushing would
    // override where the user is going.
    if (route !== START_LOCATION && !managing(route.path)) void router.push(instancesPath)
  })
}
