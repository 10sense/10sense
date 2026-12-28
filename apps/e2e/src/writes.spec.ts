import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { isApply, type FaultKind, type ReplayApi } from './api'
import {
  becomesReady,
  edit,
  fieldMessagesOf,
  fillIn,
  formOf,
  MARKER,
  pendingOf,
  valuesOf,
  type Place,
} from './form'
import { NEW_RECORDS, type NewRecord } from './forms'
import { known } from './known'
import { judgeApply, judgeWrite, type Violation } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { canSave, hasRecording, loadRecording } from './recording'
import { NEW_ROUTES, RECORD_ROUTES, recordType, ROUTES, savesSettings } from './routes'
import { evidenceOf, open, overlay, saveEvidence, withoutNotices } from './session'

/** How a write fails. */
const APPLY_FAULTS: FaultKind[] = [
  'http500',
  'denied',
  'payload',
  'noAnswer',
  'outage',
  'refused',
  'rejected',
]
const SAVE_FAULTS: FaultKind[] = [...APPLY_FAULTS, 'invalid']

/** A form that saves. */
interface Subject {
  /** What the cases are named by. */
  name: string
  route: string
  place: Place
  /** A new record, and what it is filled in with. */
  record?: NewRecord
}

const TYPES = [...new Set(RECORD_ROUTES.map(recordType))]

/** Of every type of record, the first that can be saved. */
const recordOf = (type: string) =>
  RECORD_ROUTES.find(
    (route) => recordType(route) === type && hasRecording(route) && canSave(loadRecording(route))
  )

const RECORDS: Subject[] = TYPES.flatMap((name) => {
  const route = recordOf(name)
  return route ? [{ name, route, place: 'drawer' as const }] : []
})
const NEW: Subject[] = NEW_ROUTES.flatMap((route) => {
  const record = NEW_RECORDS[route]
  return record && hasRecording(route)
    ? [{ name: route, route, place: 'drawer' as const, record }]
    : []
})
const SETTINGS: Subject[] = ROUTES.filter(
  (route) => savesSettings(route) && hasRecording(route) && loadRecording(route).saves
).map((route) => ({ name: route, route, place: 'page' }))

test('every type of record has one that can be saved', () => {
  const missing = TYPES.filter((type) => !recordOf(type))
  expect(missing, 'add such a record on the dev firewall, then `pnpm record`').toEqual([])
})

test('every other type has a new record to fill in', () => {
  const missing = NEW_ROUTES.filter((route) => !NEW_RECORDS[route] || !hasRecording(route))
  expect(missing, 'add its fields to forms.ts').toEqual([])
})

test('the recordings say which pages save', () => {
  const unknown = ROUTES.filter(
    (route) => hasRecording(route) && loadRecording(route).saves === undefined
  )
  expect(unknown, 'recorded before that was kept: run `pnpm record` for them again').toEqual([])
})

/** Opens the form and edits it. */
async function edited(page: Page, { route, place, record }: Subject) {
  const { api, errors } = await open(page, route, ...(record?.after ? [record.after] : []))
  api.offer = record?.offers ?? null
  await visit(page, route)
  expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
  const { form, save } = formOf(page, place)
  await expect(form, 'no form to edit').toBeVisible()
  if (record) {
    await fillIn(form, record.fields)
    expect(await settle(page, api), 'filling in does not settle').toEqual([])
  }
  const field = await edit(form, save)
  expect(field, 'harness: no edit makes Save ready').not.toBeNull()
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, form, save, field: field!, notices }
}

/**
 * Waits for what a failed write leaves on the page. An outage is ended for it:
 * what the form says, it says once the overlay has gone.
 */
async function failed(page: Page, api: ReplayApi, kind: FaultKind, violations: Violation[]) {
  if (kind !== 'outage') return settle(page, api)
  await overlay(page)
  if ((await shown(page)).outage === null)
    violations.push({ oracle: 'an outage shows the overlay', detail: 'no overlay' })
  api.fault = null
  await expect
    .poll(async () => (await shown(page)).outage, { timeout: 20_000 })
    .toBeNull()
    .catch(() => undefined)
  return settle(page, api)
}

/** The rules for a write that works, `since` the log's entry when it was started. */
async function judgeSaved(
  page: Page,
  api: ReplayApi,
  { place }: Subject,
  since: number,
  notices: string[],
  /** The toasts of the failure before. */
  before: string[] = []
): Promise<Violation[]> {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `saved: ${oracle}`, detail: JSON.stringify(detail) })
  const stuck = await settle(page, api)
  const { alerts, toasts } = await shown(page)
  const sent = api.writes(since).map(({ path }) => path)
  if (stuck.length) add('nothing stays busy', stuck)
  if (new Set(sent).size !== sent.length || sent.length === 0) add('the write is sent once', sent)
  // An error's toast stays until it is dismissed: what it says is no longer so.
  const stale = toasts.filter((toast) => before.includes(toast))
  if (stale.length) add("the failure's toast goes", stale)
  if (toasts.length - stale.length !== 1) add('one toast says so', toasts)
  if (place === 'drawer' && (await formOf(page, place).form.isVisible()))
    add('the drawer closes', alerts)
  if (place === 'page') {
    const left = withoutNotices(alerts, notices)
    if (left.length) add('no error is left', left)
    if (await notApplied(page).count()) add('nothing is left to apply', 'the notice is there')
  }
  return found
}

/** The notice of settings that are saved and not active. */
const notApplied = (page: Page) =>
  page.locator('main [role=note]').filter({ hasText: TEXT.notApplied })

/** What a case was about, besides what it found. */
interface Report {
  name: string
  kind: string
  field?: string
  saves?: string[]
}

async function report(testInfo: TestInfo, about: Report, found: Violation[]) {
  // What the design accepts is reported, and fails nothing.
  const accepted = found.filter((violation) => known(violation, about.name))
  const violations = found.filter((violation) => !accepted.includes(violation))
  await testInfo.attach('violations', {
    body: JSON.stringify({ ...about, violations, accepted }, null, 1),
    contentType: 'application/json',
  })
  expect(violations).toEqual([])
}

for (const subject of [...RECORDS, ...NEW, ...SETTINGS]) {
  const { name, place } = subject

  // `control` works, and `double` is pressed twice at once.
  for (const kind of ['control', 'double'] as const) {
    const label = `${name} | save | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, save, field, notices } = await edited(page, subject)
      const mark = api.log.length
      if (kind === 'double') {
        // Both before the first is answered, as a double click is.
        api.writeDelay = 300
        await save.evaluate((button: HTMLElement) => (button.click(), button.click()))
      } else await save.click()
      const violations = await judgeSaved(page, api, subject, mark, notices)
      if (errors.length)
        violations.push({ oracle: 'saved: no error logged', detail: JSON.stringify(errors) })
      if (violations.length) await saveEvidence(page, evidenceOf(label))
      const saves = api.writes(mark).map(({ path }) => path)
      await report(testInfo, { name, kind, field, saves }, violations)
    })
  }

  for (const kind of SAVE_FAULTS) {
    const label = `${name} | save | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, form, save, field, notices } = await edited(page, subject)
      const values = JSON.stringify(await valuesOf(form))
      const pending = await pendingOf(page)
      let mark = api.log.length
      api.fault = { kind, target: 'writes', marker: MARKER }
      await save.click()

      const violations: Violation[] = []
      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      const isOpen = await form.isVisible()
      violations.push(
        ...judgeWrite({
          kind,
          shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
          fieldMessages: isOpen ? await fieldMessagesOf(form) : [],
          // A field is known only by the marker, which is text.
          fieldKnown: !/^(switch \d+|select)$/.test(field),
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ path }) => path),
          open: isOpen,
          editsKept: isOpen && JSON.stringify(await valuesOf(form)) === values,
          pendingKept: (await pendingOf(page)) === pending,
        })
      )
      if (violations.length) await saveEvidence(page, evidenceOf(label))

      // The fault goes, and the user presses Save again. A field's message goes with an edit.
      api.fault = null
      if (isOpen) {
        // Where it is at none, Save is ready as it is.
        if (kind === 'invalid' && !(await becomesReady(save))) await edit(form, save)
        mark = api.log.length
        if (await becomesReady(save)) {
          await save.click()
          const after = await judgeSaved(page, api, subject, mark, notices)
          if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
          violations.push(...after)
        } else violations.push({ oracle: 'Save is ready again', detail: 'it is not' })
      }
      await report(testInfo, { name, kind, field }, violations)
    })
  }
}

// Settings that are applied as they are saved: the save works, and applying them fails.
for (const subject of SETTINGS) {
  for (const kind of APPLY_FAULTS) {
    const label = `${subject.name} | apply | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, save, notices } = await edited(page, subject)
      const pending = await pendingOf(page)
      let mark = api.log.length
      api.fault = { kind, target: 'applies' }
      await save.click()

      const violations: Violation[] = []
      if (kind === 'outage') {
        await expect
          .poll(() => api.writes(mark).some(isApply), { timeout: 2000 })
          .toBe(true)
          .catch(() => undefined)
      } else await settle(page, api)
      test.skip(!api.writes(mark).some(isApply), 'the save applies itself, or leaves it to do')

      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      const notice = notApplied(page)
      violations.push(
        ...judgeApply({
          kind,
          shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
          notice: (await notice.count()) ? await notice.first().innerText() : null,
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ path }) => path),
          pendingKept: (await pendingOf(page)) === pending,
        })
      )
      if (violations.length) await saveEvidence(page, evidenceOf(label))

      // The fault goes, and the user applies again: that alone, not another save.
      api.fault = null
      if (await notice.count()) {
        mark = api.log.length
        await notice.getByRole('button', { name: TEXT.applyAgain }).click()
        const after = await judgeSaved(page, api, subject, mark, notices, under.toasts)
        const sent = api.writes(mark)
        if (!sent.every(isApply))
          after.push({ oracle: 'applying again does not save', detail: JSON.stringify(sent) })
        if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
        violations.push(...after)
      }
      await report(testInfo, { name: subject.name, kind }, violations)
    })
  }
}
