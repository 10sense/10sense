import type { Locator, Page } from '@playwright/test'
import type { Fill } from './forms'

/** What an edit types: valid in a name, and found again in what is posted. */
export const MARKER = 'fuzz1'

/** Where a form is: in the open drawer, with its Save in the footer, or on the page itself. */
export type Place = 'drawer' | 'page'

export function formOf(page: Page, place: Place) {
  const within = page.locator(place === 'drawer' ? '.route-drawer' : 'main form:has([type=submit])')
  return {
    form: place === 'drawer' ? within.locator('form') : within,
    save: within.locator('button[type=submit]'),
  }
}

/** Save would send the form: it does not wait for a check, a correction or an edit. */
export const isReady = async (save: Locator) =>
  (await save.count()) === 1 &&
  (await save.isEnabled()) &&
  (await save.getAttribute('aria-disabled')) === null

/** From an edit until the firewall's check of it is asked for (useRemoteChecks), and some. */
const CHECK_DELAY = 400

/** How long Save is held (ms) for it to stay so. */
const HELD = 600

/**
 * Waits for `ready`. Not at once after an edit: a form that can be saved without
 * edits is ready before the check of the edit begins.
 */
export async function becomesReady(save: Locator, timeout = 2500): Promise<boolean> {
  const until = Date.now() + timeout
  await save.page().waitForTimeout(CHECK_DELAY)
  let heldSince: number | null = null
  while (Date.now() < until) {
    if (await isReady(save)) return true
    // Held for a correction, not for a check under way, in which it is not dimmed.
    const held = await save.evaluate((button) => button.classList.contains('v-btn--disabled'))
    heldSince = held ? (heldSince ?? Date.now()) : null
    if (heldSince !== null && Date.now() - heldSince > HELD) return false
    await save.page().waitForTimeout(100)
  }
  return false
}

/** The fields' labels, without the mark of a required one. */
const labelsOf = async (fields: Locator) =>
  (
    await fields.evaluateAll((all) =>
      all.map((field) => {
        const { labels, id } = field as HTMLInputElement
        return labels?.[0]?.textContent?.trim() || field.getAttribute('aria-label') || id
      })
    )
  ).map((label) => label.replace(/\s*\*\s*\(required\)$/, ''))

/** Fills in the open form (`NewRecord.fields`). Throws when it has no such field or option. */
export async function fillIn(form: Locator, values: Record<string, Fill>) {
  for (const [label, value] of Object.entries(values)) {
    const inputs = form.locator('input:visible:enabled, textarea:visible:enabled')
    const index = (await labelsOf(inputs)).indexOf(label)
    if (index < 0) throw new Error(`harness: no field "${label}" in the form`)
    const field = inputs.nth(index)
    if (typeof value === 'string') {
      await field.fill(value)
      continue
    }
    if ('tick' in value) {
      await field.check()
      continue
    }
    if ('enter' in value) {
      await field.fill(value.enter)
      await field.press('Enter')
    } else {
      await field.click()
      const options = form.page().locator('[role=option]:visible:not([aria-selected=true])')
      await (
        value.pick === true
          ? options.first()
          : options.getByText(value.pick, { exact: true }).first()
      ).click()
    }
    // Leaves the field, which closes the list of one that takes several.
    await field.press('Tab')
  }
}

/** The fields by which a record is edited: a description first, which no check minds. */
const DESCRIPTION = /descr|comment|full name/i

/**
 * Edits the open form so that it can be saved: adds the marker to a text field,
 * else turns a switch, else chooses another option. Returns what it edited, or null when nothing it tried
 * made Save ready.
 */
export async function edit(form: Locator, save: Locator): Promise<string | null> {
  const texts = form.locator(
    'input[type=text]:visible:enabled:not([readonly]):not([role=combobox]), textarea:visible:enabled:not([readonly])'
  )
  const labels = await labelsOf(texts)
  const order = labels
    .map((label, index) => ({ label, index }))
    .sort((a, b) => Number(DESCRIPTION.test(b.label)) - Number(DESCRIPTION.test(a.label)))
  for (const { label, index } of order.slice(0, 5)) {
    const field = texts.nth(index)
    const before = await field.inputValue()
    await field.fill(before + MARKER)
    if (await becomesReady(save)) return label
    await field.fill(before)
  }
  const toggles = form.locator('input[type=checkbox]:visible:enabled')
  for (let index = 0; index < Math.min(await toggles.count(), 3); index++) {
    const toggle = toggles.nth(index)
    await toggle.click()
    if (await becomesReady(save)) return `switch ${index + 1}`
    await toggle.click()
  }
  const select = form.locator('[role=combobox]:visible:enabled').first()
  if (await select.count()) {
    await select.click()
    await form.page().locator('[role=option]:visible:not([aria-selected=true])').first().click()
    if (await becomesReady(save)) return 'select'
  }
  return null
}

/** Every field's value, to tell whether the edits are still there. */
export const valuesOf = (form: Locator): Promise<string[]> =>
  form
    .locator('input, textarea')
    .evaluateAll((fields) =>
      (fields as HTMLInputElement[]).map((field) =>
        field.type === 'checkbox' || field.type === 'radio' ? String(field.checked) : field.value
      )
    )

/** The messages of the fields marked as wrong, as assistive technology finds them. */
export const fieldMessagesOf = (form: Locator): Promise<string[]> =>
  form.locator('[aria-invalid=true]').evaluateAll((fields) =>
    fields.map((field) =>
      (field.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
        .join(' ')
    )
  )

/** What is saved and waits to be applied, as the app keeps it (reconfigureStore). */
export const pendingOf = (page: Page) =>
  page.evaluate(() => localStorage.getItem('10sense.reconfigure'))
