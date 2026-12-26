import type { Violation } from './oracles'
import type { Target } from './recording'

/** A violation the design accepts: reported by `pnpm summary`, and fails no case. */
interface Known {
  oracle: string
  /** The request that fails, without `/api`. */
  path: RegExp
  reason: string
}

/** Each with its reason. Shorten it when the app changes, never the other way without one. */
const KNOWN: Known[] = [
  {
    oracle: 'a failed load is shown in place',
    path: /^\/tensense\/model\/validate\//,
    reason:
      'A live check that fails checks nothing (useRemoteChecks): the form stays usable, and saving has the firewall check again.',
  },
]

export const known = ({ oracle }: Violation, target?: Target) =>
  !!target &&
  KNOWN.some((entry) => entry.oracle === oracle && entry.path.test(target.path.replace('/api', '')))
