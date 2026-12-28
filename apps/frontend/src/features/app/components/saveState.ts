/** What a form knows about its Save, each fact as it is: none is masked by another. */
export interface SaveFlags {
  /** The form is being saved. */
  busy?: boolean
  /** It cannot be saved here, whatever its fields hold: a sample, not loaded, not ready. */
  blocked?: boolean
  /** It has no edits. */
  clean?: boolean
  /** The firewall is checking its last edit. */
  verifying?: boolean
  /** A check fails. */
  invalid?: boolean
}

/**
 * What Save shows. A press goes through to the form when `ready`, which then
 * saves, and when `invalid`, which then shows what to correct instead
 * (`showFailures`); in any other state it does nothing.
 */
export type SaveState = 'saving' | 'blocked' | 'clean' | 'verifying' | 'invalid' | 'ready'

/**
 * The one place that decides which of the form's facts its Save shows: the
 * first that applies. The form passes the state to its `SaveButton` and asks it
 * before it submits, as Enter in a field submits without the button.
 */
export function saveState({ busy, blocked, clean, verifying, invalid }: SaveFlags): SaveState {
  if (busy) return 'saving'
  if (blocked) return 'blocked'
  // A form without edits does not say that it verifies: the check on load is one too.
  if (verifying) return clean ? 'clean' : 'verifying'
  // Before `clean`: a new record as it opens says which fields to fill in.
  if (invalid) return 'invalid'
  if (clean) return 'clean'
  return 'ready'
}
