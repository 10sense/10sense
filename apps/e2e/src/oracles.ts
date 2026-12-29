import { FIREWALL_SAYS, type FaultKind } from './api'
import { TEXT, type Shown } from './page'

/** Something the app did that the design does not allow. */
export interface Violation {
  /** The rule, in a few words: what findings are grouped by. */
  oracle: string
  detail: string
}

/** What the oracles judge: the page once it settled with the fault on. */
export interface Evidence {
  kind: FaultKind | 'control'
  shown: Shown
  /** What was still busy when the wait for the page ran out. */
  stuck: string[]
  /** `console.error` lines, and uncaught errors behind `UNCAUGHT`. */
  errors: string[]
  /** How often the request that fails was sent. */
  sent: number
  /** The request is one that repeats by itself. */
  polled: boolean
}

/** What marks an error nothing caught, a rejected promise among them. */
export const UNCAUGHT = 'uncaught: '

/** Chromium's own line for a request that failed: not the app's. */
const BROWSER_NOISE = /^Failed to load resource/
/** lib/apiErrors logs where an answer is not as expected. */
const UNEXPECTED_ANSWER = /^Unexpected answer from the firewall at:/

const causeText: Partial<Record<FaultKind, string>> = {
  http500: TEXT.failed(500),
  denied: TEXT.forbidden,
  payload: TEXT.unexpected,
  noAnswer: TEXT.noAnswer,
}

/** The rules for a page under a fault (who shows what: 10sense #225). */
export function judge({ kind, shown, stuck, errors, sent, polled }: Evidence): Violation[] {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) })

  const unexpected = errors.filter(
    (line) => !BROWSER_NOISE.test(line) && !(kind === 'payload' && UNEXPECTED_ANSWER.test(line))
  )
  const uncaught = unexpected.filter((line) => line.startsWith(UNCAUGHT))
  const logged = unexpected.filter((line) => !line.startsWith(UNCAUGHT))
  if (uncaught.length) add('no uncaught error', uncaught)
  // lib/apiErrors logs where an answer went wrong, never the answer: it can hold secrets.
  if (logged.length) add('no error logged to the console', logged)

  if (kind === 'outage') {
    // The app shell's overlay says it; the reads wait under it, so the page may show as loading.
    if (shown.outage === null) add('an outage shows the overlay', 'no overlay')
    else if (
      !shown.outage.includes(TEXT.outageTitle) ||
      !shown.outage.includes(TEXT.outageUnreachable)
    )
      add('the overlay says why', shown.outage)
    if (shown.alerts.length) add('no error under the overlay', shown.alerts)
    if (shown.toasts.length) add('no toast for a failed load', shown.toasts)
    return found
  }

  if (stuck.length) add('nothing stays busy', stuck)
  if (shown.outage !== null) add('no overlay while the firewall answers', shown.outage)
  if (shown.toasts.length) add('no toast for a failed load', shown.toasts)

  if (kind === 'control') {
    if (shown.alerts.length) add('no error without a fault', shown.alerts)
    return found
  }

  const cause = causeText[kind]!
  if (shown.alerts.length === 0) add('a failed load is shown in place', 'no error on the page')
  else if (!shown.alerts.some((alert) => alert.includes(cause)))
    add('the error says the cause', { expected: cause, shown: shown.alerts })

  // Sent again once after the check found the firewall up, then it is the request's own failure.
  // Each caller's request is: an odd number means one was not sent again, or more than once.
  if (kind === 'noAnswer' && (polled ? sent < 2 : sent % 2 !== 0))
    add('an unanswered read is sent again once', `sent ${sent} times`)
  return found
}

/** What the rules for a failed save judge: the form once the save has failed. */
export interface WriteEvidence {
  kind: FaultKind
  shown: Shown
  /** The messages at the form's fields. */
  fieldMessages: string[]
  /** The firewall's message named a field of the form. */
  fieldKnown: boolean
  stuck: string[]
  errors: string[]
  /** The paths of the writes sent. */
  sent: string[]
  /** The form is still there, */
  open: boolean
  /** with what the user typed, */
  editsKept: boolean
  /** and nothing more waits to be applied. */
  pendingKept: boolean
}

const writeCause: Partial<Record<FaultKind, string>> = {
  http500: TEXT.failed(500),
  denied: TEXT.forbidden,
  payload: TEXT.unexpected,
  noAnswer: TEXT.unreachable,
  outage: TEXT.unreachable,
  refused: FIREWALL_SAYS,
  inUse: TEXT.inUse,
}

/** The rules for a save that failed: told once, where it was started, and nothing lost. */
export function judgeWrite(evidence: WriteEvidence): Violation[] {
  const { kind, shown, fieldMessages, stuck, errors, sent } = evidence
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) })

  const unexpected = errors.filter(
    (line) => !BROWSER_NOISE.test(line) && !(kind === 'payload' && UNEXPECTED_ANSWER.test(line))
  )
  if (unexpected.length) add('no error logged by a failed save', unexpected)
  // It may have reached the firewall: sent again, it could apply twice.
  if (sent.length !== 1) add('a failed write is sent once', sent)
  if (stuck.length) add('nothing stays busy after a failed save', stuck)
  if (!evidence.open) add('the form stays open', 'it closed')
  else if (!evidence.editsKept) add('the edits are kept', 'the fields changed')
  if (!evidence.pendingKept) add('a failed save leaves nothing to apply', 'something is pending')
  if (shown.toasts.length) add('no toast for a failed save', shown.toasts)

  if (kind === 'invalid') {
    const said = fieldMessages.filter((message) => message.includes(FIREWALL_SAYS)).length
    if (evidence.fieldKnown && said !== 1)
      add("the firewall's message is at its field", { fields: fieldMessages, shown: shown.alerts })
    if (!evidence.fieldKnown && !shown.alerts.some((alert) => alert.includes(FIREWALL_SAYS)))
      add("the firewall's message is shown", shown.alerts)
    return found
  }
  if (shown.alerts.length !== 1) add('one notice says that the save failed', shown.alerts)
  const cause = writeCause[kind]
  if (cause && shown.alerts.length && !shown.alerts.some((alert) => alert.includes(cause)))
    add('the notice says the cause', { expected: cause, shown: shown.alerts })
  return found
}

/** What the rules for a failed apply judge: the settings are saved, but not active. */
export interface ApplyEvidence {
  kind: FaultKind
  shown: Shown
  /** The "saved, but not active yet" notice, with its button. */
  notice: string | null
  stuck: string[]
  errors: string[]
  /** The paths of the writes sent: the save and the apply. */
  sent: string[]
  pendingKept: boolean
}

/** The rules for settings that were saved while applying them failed. */
export function judgeApply(evidence: ApplyEvidence): Violation[] {
  const { kind, shown, notice, stuck, errors, sent } = evidence
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) })
  const unexpected = errors.filter(
    (line) => !BROWSER_NOISE.test(line) && !(kind === 'payload' && UNEXPECTED_ANSWER.test(line))
  )
  if (unexpected.length) add('no error logged by a failed apply', unexpected)
  if (new Set(sent).size !== sent.length) add('a failed apply is sent once', sent)
  if (stuck.length) add('nothing stays busy after a failed apply', stuck)
  // The notice is an alert itself (`SettingsForm`): anything besides it is one too many.
  const others = shown.alerts.filter((alert) => !alert.includes(TEXT.notApplied))
  if (others.length) add('a failed apply is no failed save', others)
  if (evidence.pendingKept) add('a failed apply leaves something to apply', 'nothing is pending')
  // The form that shows the notice is there to tell it (`useFailureViewer`).
  if (shown.toasts.length) add('no toast besides the notice of a failed apply', shown.toasts)
  if (notice === null) {
    add('a notice says that the settings are not active', 'no notice')
    return found
  }
  const cause = writeCause[kind]
  if (cause && !notice.includes(cause))
    add('the notice of a failed apply says the cause', { expected: cause, notice })
  return found
}

/** What the rules for something done at once from a page, such as a row's toggle, judge. */
export interface ActionEvidence {
  kind: FaultKind
  shown: Shown
  stuck: string[]
  errors: string[]
  sent: string[]
  /** The control shows the state it had. */
  stateKept: boolean
  pendingKept: boolean
}

/** The rules for such an action that failed: told once, and the page shows what the firewall has. */
export function judgeAction(evidence: ActionEvidence): Violation[] {
  const { kind, shown, stuck, errors, sent } = evidence
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `action: ${oracle}`, detail: JSON.stringify(detail) })
  const unexpected = errors.filter(
    (line) => !BROWSER_NOISE.test(line) && !(kind === 'payload' && UNEXPECTED_ANSWER.test(line))
  )
  if (unexpected.length) add('no error logged', unexpected)
  if (sent.length === 0 || new Set(sent).size !== sent.length) add('it is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  if (!evidence.stateKept) add('the control shows the state as it is', 'it shows the new one')
  if (!evidence.pendingKept) add('nothing more waits to be applied', 'something is pending')
  const told = [...shown.alerts, ...shown.toasts]
  if (told.length !== 1) add('the failure is told once', told)
  const cause = writeCause[kind]
  if (cause && told.length && !told.some((text) => text.includes(cause)))
    add('the cause is told', { expected: cause, told })
  return found
}

/** What the rules for a failed apply of pending changes judge. */
export interface PendingEvidence {
  kind: FaultKind
  shown: Shown
  /** The button's open menu, which says why; null when it is closed. */
  menu: string | null
  /** The button can be pressed again. */
  ready: boolean
  stuck: string[]
  errors: string[]
  sent: string[]
  /** What was pending still is. */
  pendingKept: boolean
}

/** The rules for the pending changes button when applying fails: it says so itself, and stays. */
export function judgePending(evidence: PendingEvidence): Violation[] {
  const { kind, shown, menu, stuck, errors, sent } = evidence
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `pending: ${oracle}`, detail: JSON.stringify(detail) })
  const unexpected = errors.filter(
    (line) => !BROWSER_NOISE.test(line) && !(kind === 'payload' && UNEXPECTED_ANSWER.test(line))
  )
  if (unexpected.length) add('no error logged', unexpected)
  if (sent.length === 0 || new Set(sent).size !== sent.length) add('the apply is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  if (!evidence.pendingKept) add('the changes stay pending', 'they are gone')
  if (!evidence.ready) add('it can be pressed again', 'it cannot')
  if (shown.alerts.length || shown.toasts.length)
    add('told at the button only', [...shown.alerts, ...shown.toasts])
  const cause = writeCause[kind]
  if (menu === null) add('the menu opens with the failure', 'it is closed')
  else if (cause && !menu.includes(cause)) add('the menu says the cause', { expected: cause, menu })
  return found
}

/** The rules for the page after the fault has gone. */
export function judgeRecovery(shown: Shown, stuck: string[], page: string, baseline: string) {
  const found: Violation[] = []
  if (stuck.length)
    found.push({ oracle: 'recovered: nothing stays busy', detail: stuck.join(', ') })
  if (shown.outage !== null)
    found.push({ oracle: 'recovered: the overlay goes', detail: shown.outage })
  if (shown.alerts.length)
    found.push({ oracle: 'recovered: no error left', detail: JSON.stringify(shown.alerts) })
  if (page !== baseline)
    found.push({
      oracle: 'recovered: the page is as without the fault',
      detail: diff(baseline, page),
    })
  return found
}

/** The lines that differ, a few of them. */
export function diff(expected: string, actual: string): string {
  const was = expected.split('\n')
  const is = actual.split('\n')
  const lines: string[] = []
  for (const line of was) if (!is.includes(line)) lines.push(`- ${line.trim()}`)
  for (const line of is) if (!was.includes(line)) lines.push(`+ ${line.trim()}`)
  return lines.slice(0, 12).join('\n')
}
