import { expect, test } from '@playwright/test'
import type { FaultKind } from './api'
import { becomesReady, edit, fieldMessagesOf, formOf, MARKER, pendingOf, valuesOf } from './form'
import { judgeWrite, type Violation } from './oracles'
import { settle, shown, visit } from './page'
import { canSave, hasRecording, loadRecording } from './recording'
import { RECORD_ROUTES, recordType } from './routes'
import { evidenceOf, open, overlay, saveEvidence, withoutNotices } from './session'

/** How a save fails; `control` works, and `double` is pressed twice at once. */
const KINDS: (FaultKind | 'control' | 'double')[] = [
  'control',
  'double',
  'http500',
  'denied',
  'payload',
  'noAnswer',
  'outage',
  'refused',
  'rejected',
  'invalid',
]

const TYPES = [...new Set(RECORD_ROUTES.map(recordType))]

/** Of every type of record, the first that can be saved. */
const recordOf = (type: string) =>
  RECORD_ROUTES.find(
    (route) => recordType(route) === type && hasRecording(route) && canSave(loadRecording(route))
  )

test('every type of record has one that can be saved', () => {
  const missing = TYPES.filter((type) => !recordOf(type))
  expect(missing, 'add such a record on the dev firewall, then `pnpm record`').toEqual([])
})

for (const type of TYPES) {
  const route = recordOf(type)
  if (!route) continue
  for (const kind of KINDS) {
    const label = `${type} | save | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors } = await open(page, route)
      await visit(page, route)
      expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
      const { drawer, form, save } = formOf(page)
      await expect(form, 'no form to edit').toBeVisible()
      const field = await edit(form, save)
      expect(field, 'harness: no edit makes Save ready').not.toBeNull()
      const notices = (await shown(page)).alerts

      const edited = await valuesOf(form)
      const pending = await pendingOf(page)
      const works = kind === 'control' || kind === 'double'
      errors.length = 0
      let mark = api.log.length
      if (!works) api.fault = { kind, target: 'writes', marker: MARKER }
      if (kind === 'double') {
        // Both before the first is answered, as a double click is.
        api.writeDelay = 300
        await save.evaluate((button: HTMLElement) => (button.click(), button.click()))
      } else await save.click()

      const violations: Violation[] = []
      if (!works) {
        const stuck = kind === 'outage' ? await overlay(page) : await settle(page, api)
        const during = await shown(page)
        if (kind === 'outage') {
          // What the form says, it says once the overlay has gone.
          if (during.outage === null)
            violations.push({ oracle: 'an outage shows the overlay', detail: 'no overlay' })
          api.fault = null
          await expect
            .poll(async () => (await shown(page)).outage, { timeout: 20_000 })
            .toBeNull()
            .catch(() => undefined)
          stuck.push(...(await settle(page, api)))
        }
        const under = await shown(page)
        const isOpen = await drawer.isVisible()
        violations.push(
          ...judgeWrite({
            kind,
            shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
            fieldMessages: isOpen ? await fieldMessagesOf(form) : [],
            // A field is known only by the marker: a switch has none.
            fieldKnown: !field!.startsWith('switch '),
            stuck,
            errors: [...errors],
            sent: api.writes(mark).map(({ path }) => path),
            open: isOpen,
            editsKept: isOpen && JSON.stringify(await valuesOf(form)) === JSON.stringify(edited),
            pendingKept: (await pendingOf(page)) === pending,
          })
        )
        if (violations.length) await saveEvidence(page, evidenceOf(label))

        // The fault goes, and the user presses Save again. A field's message goes with an edit.
        api.fault = null
        mark = api.log.length
        errors.length = 0
        if (isOpen) {
          if (kind === 'invalid') await edit(form, save)
          if (await becomesReady(save)) await save.click()
          else violations.push({ oracle: 'Save is ready again', detail: 'it is not' })
        }
      }

      // The save works.
      const stuck = await settle(page, api)
      const sent = api.writes(mark)
      const after = await shown(page)
      const add = (oracle: string, detail: string) => violations.push({ oracle, detail })
      if (stuck.length) add('saved: nothing stays busy', stuck.join(', '))
      const saves = sent.map(({ path }) => path)
      if (new Set(saves).size !== saves.length || saves.length === 0)
        add('saved: the write is sent once', JSON.stringify(saves))
      if (await drawer.isVisible()) add('saved: the drawer closes', JSON.stringify(after.alerts))
      if (after.toasts.length !== 1) add('saved: one toast says so', JSON.stringify(after.toasts))
      if (works && errors.length) add('saved: no error logged', JSON.stringify(errors))
      if (violations.some(({ oracle }) => oracle.startsWith('saved')))
        await saveEvidence(page, evidenceOf(`${label} | after`))

      await testInfo.attach('violations', {
        body: JSON.stringify({ type, kind, field, saves, violations, accepted: [] }, null, 1),
        contentType: 'application/json',
      })
      expect(violations).toEqual([])
    })
  }
}
