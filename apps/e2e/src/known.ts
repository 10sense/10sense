import type { Violation } from './oracles'
import type { Target } from './recording'

/** A violation the design accepts: reported by `pnpm summary`, and fails no case. */
interface Known {
  oracle: string
  /** The request that fails, without `/api`. */
  path: RegExp
  /** The routes it holds on; every route without it. */
  route?: RegExp
  reason: string
}

/** Each with its reason. Shorten it when the app changes, never the other way without one. */
const KNOWN: Known[] = [
  {
    oracle: 'a failed load is shown in place',
    path: /^\/interfaces\/overview\/interfaces_info$/,
    // Where it only colours: a page that lists interfaces from it must say when it fails.
    route: /^\/(services\/unbound\/settings|reporting\/traffic\/graph)$/,
    reason:
      'Only gives interface badges and lines their app-wide colour, order and name (useNetworkInterfaceColors); the page falls back to its own list. Accepted 2026-12-27.',
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/tensense\/model\/validate\//,
    reason:
      'A live check that fails checks nothing (useRemoteChecks): the form stays usable, and saving has the firewall check again.',
  },
]

export const known = ({ oracle }: Violation, route: string, target?: Target) =>
  !!target &&
  KNOWN.some(
    (entry) =>
      entry.oracle === oracle &&
      entry.path.test(target.path.replace('/api', '')) &&
      (entry.route?.test(route) ?? true)
  )
