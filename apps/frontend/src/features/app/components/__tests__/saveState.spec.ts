import { describe, expect, it } from 'vitest'
import { saveState, type SaveFlags, type SaveState } from '../saveState'

const names = ['busy', 'blocked', 'clean', 'verifying', 'invalid'] as const
type Flags = Required<SaveFlags>

/** Every combination of the flags. */
const combinations = Array.from(
  { length: 2 ** names.length },
  (_, bits) =>
    Object.fromEntries(names.map((name, at) => [name, (bits & (1 << at)) !== 0])) as Flags
)
const describeFlags = (flags: Flags) => names.filter((name) => flags[name]).join(' + ') || 'none'

/**
 * What Save showed before `saveState`: as `SaveButton` had it, with `disabled`
 * as its callers passed it.
 */
function before({ busy, blocked, clean, verifying, invalid }: Flags) {
  const disabled = blocked || (invalid && !verifying)
  const idle = busy || clean || disabled
  return { idle, checking: verifying && !idle, hinted: disabled && !busy }
}

const idleStates: SaveState[] = ['saving', 'blocked', 'clean', 'invalid']
const hintedStates: SaveState[] = ['blocked', 'invalid']

describe('saveState', () => {
  it('has every combination of the flags to check', () => {
    expect(new Set(combinations.map(describeFlags)).size).toBe(32)
  })

  it.each(combinations.map((flags) => [describeFlags(flags), flags] as const))(
    'shows what Save showed before, with %s',
    (_, flags) => {
      const state = saveState(flags)
      expect({
        idle: idleStates.includes(state),
        checking: state === 'verifying',
        hinted: hintedStates.includes(state),
      }).toEqual(before(flags))
      // The spinner of a save, and which of the two hints.
      expect(state === 'saving').toBe(flags.busy)
      expect(state === 'blocked').toBe(flags.blocked && !flags.busy)
    }
  )

  it.each<[SaveState, SaveFlags]>([
    ['ready', {}],
    ['saving', { busy: true, blocked: true }],
    ['blocked', { blocked: true, invalid: true, verifying: true }],
    // Opening a form checks it: it does not say so.
    ['clean', { clean: true, verifying: true, invalid: true }],
    ['verifying', { verifying: true, invalid: true }],
    // A new record as it opens, with required fields to fill in.
    ['invalid', { clean: true, invalid: true }],
    ['clean', { clean: true }],
  ])('is %s for %o', (state, flags) => {
    expect(saveState(flags)).toBe(state)
  })
})
