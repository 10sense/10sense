import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Where the app is warmed up, and what the shell's own requests are taken from. */
export const SHELL_ROUTE = '/power'

/** The app's pages as `pnpm inventory` found them on the dev firewall. */
interface Inventory {
  /** Pages, and the drawers for a new record. */
  routes: string[]
}

const INVENTORY = join(import.meta.dirname, 'routes.json')

/**
 * Left out of the tests: the firewall's Migration assistant, its pages and the
 * counts by which the Firewall menu decides to offer it.
 */
const OUT_OF_SCOPE = /^(\/api)?\/firewall\/migration(\/|$)/
export const inScope = (path: string) => !OUT_OF_SCOPE.test(path)

/** The routes under test: every page of the inventory in scope, but the shell's own. */
export const ROUTES: string[] = existsSync(INVENTORY)
  ? (JSON.parse(readFileSync(INVENTORY, 'utf8')) as Inventory).routes.filter(
      (path) => path !== SHELL_ROUTE && inScope(path)
    )
  : []

/** A route's name in a file name. */
export const slug = (path: string) => path.replace(/^\//, '').replaceAll('/', '_') || 'root'
