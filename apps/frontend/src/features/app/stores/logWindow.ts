/**
 * How a log's entries, asked for in parts, are put together. The firewall gives
 * them no identity (`rnum` counts back from the newest, so each new line changes
 * it for all others), and new lines push older ones on to later pages. So the
 * parts are joined where they hold the same lines. All runs here are oldest first.
 */

/** Entries in a request, unless more are needed to reach what is held. */
export const PAGE = 100
/** Rows two runs must share: a shorter match may be a burst of identical lines. */
const SHARED = 10

/**
 * Where `b` starts in `a`: negative when it starts before `a`, null when the two
 * do not share enough. Both hold their lines' contents.
 */
export function shiftOf(a: readonly string[], b: readonly string[]): number | null {
  if (a.length === 0 || b.length === 0) return null
  const at = startIn(a, b)
  if (at !== null) return at
  const before = startIn(b, a)
  return before === null ? null : -before
}

function startIn(a: readonly string[], b: readonly string[]): number | null {
  const enough = Math.min(SHARED, a.length, b.length)
  for (let start = 0; start < a.length; start++) {
    const shared = Math.min(a.length - start, b.length)
    if (shared < enough) return null
    let same = 0
    while (same < shared && a[start + same] === b[same]) same++
    if (same === shared) return start
  }
  return null
}

/** A page as the firewall counts them: `current` starts at 1, from the newest entry. */
export interface LogPage {
  rowCount: number
  current: number
}

/**
 * The page that has the entry `depth` entries back from the newest, enough
 * entries after it to join on, and older ones; of `size` entries or more.
 */
export function pageBefore(depth: number, size = PAGE): LogPage {
  const from = Math.max(0, depth - SHARED)
  const skipped = Math.floor(from / size)
  return skipped === 0
    ? { rowCount: depth + size, current: 1 }
    : { rowCount: Math.floor(from / skipped), current: skipped + 1 }
}

/** How far back from the newest entry a full page reaches. */
export const pageEnd = ({ rowCount, current }: LogPage) => rowCount * current
