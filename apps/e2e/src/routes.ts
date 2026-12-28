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

/** Links to single records, from `pnpm inventory`: local only, as they hold the firewall's ids. */
const RECORDS = join(import.meta.dirname, '..', '.recordings', 'records.json')

/** Links under `edit` whose drawer saves nothing: it shows an entry, or sample data. */
const VIEW_ONLY =
  /^\/(settings\/(activity|updates)|firewall\/(log-files|schedules)|reporting\/insight|vpn\/status|services\/monit\/status)\//

/** What kind of record a link is to: the link without its ids. */
export const recordType = (path: string) =>
  path
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}(?=\/|$)/g, '/:id')
    .replace(/\/edit\/[^/]+$/, '/edit/:id')

/** How many records of a type are recorded: the first may be one that cannot be saved. */
const PER_TYPE = 3

/** Links to the drawers that edit a record, a few for every type the firewall has a record of. */
export const RECORD_ROUTES: string[] = existsSync(RECORDS)
  ? (JSON.parse(readFileSync(RECORDS, 'utf8')) as string[])
      .filter((path) => /\/(edit|peers)\/[^/?]+$/.test(path) && !VIEW_ONLY.test(path))
      .filter((path, index, all) => {
        const type = recordType(path)
        return all.slice(0, index).filter((other) => recordType(other) === type).length < PER_TYPE
      })
  : []

/** Pages with a submit button that saves nothing on the firewall, or nothing yet. */
const NOT_SAVED: { path: RegExp; reason: string }[] = [
  { path: /\/create$/, reason: 'A drawer for a new record.' },
  { path: /^\/firewall\/settings\//, reason: 'Sample data.' },
  { path: /^\/firewall\/diagnostics\/aliases$/, reason: 'Adds an address to a table.' },
  {
    path: /^\/(interfaces\/tests|routing)\/(dns-lookup|ping|port-probe|trace-route)$/,
    reason: 'A tool.',
  },
  { path: /^\/settings\/authentication\/tester$/, reason: 'A tool.' },
  { path: /^\/settings\/general\/appearance$/, reason: 'Kept in the browser.' },
]

/** Whether a page that has a submit button is a settings form that saves. */
export const savesSettings = (route: string) => !NOT_SAVED.some(({ path }) => path.test(route))

/** Drawers for something new that are no such case: sample data, a capture that starts, and a file to upload. */
const NO_RECORD =
  /^\/(firewall\/schedules|interfaces\/packet-capture|services\/captive-portal\/templates)\/create$/

/** Drawers for a new record of a type the firewall has no record of, so that no edit drawer covers it. */
export const NEW_ROUTES = ROUTES.filter(
  (route) =>
    route.endsWith('/create') &&
    !NO_RECORD.test(route) &&
    !RECORD_ROUTES.some((edit) => recordType(edit) === route.replace(/create$/, 'edit/:id'))
)
