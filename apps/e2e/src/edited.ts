import { expect, type Page } from '@playwright/test'
import { edit, fillIn, formOf, type Place } from './form'
import type { NewRecord } from './forms'
import { settle, shown, visit } from './page'
import { canSave, hasRecording, loadRecording } from './recording'
import { RECORD_ROUTES, recordType } from './routes'
import { open } from './session'

/** A form that saves. */
export interface Subject {
  /** What the cases are named by. */
  name: string
  route: string
  place: Place
  /** A new record, and what it is filled in with. */
  record?: NewRecord
}

/** Of every type of record, the first that can be saved. */
export const recordOf = (type: string) =>
  RECORD_ROUTES.find(
    (route) => recordType(route) === type && hasRecording(route) && canSave(loadRecording(route))
  )

/** Opens the form and edits it. */
export async function edited(page: Page, { route, place, record }: Subject) {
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
