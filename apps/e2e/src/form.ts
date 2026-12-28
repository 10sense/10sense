import type { Locator, Page } from '@playwright/test'

/** What an edit types: valid in a name, and found again in what is posted. */
export const MARKER = 'fuzz1'

/** The open form: a drawer's, or the page's own. Its Save may sit outside it, in the drawer's footer. */
export function formOf(page: Page) {
  const drawer = page.locator('.route-drawer')
  return { drawer, form: drawer.locator('form'), save: drawer.locator('button[type=submit]') }
}

/** Save would send the form: it does not wait for a check, a correction or an edit. */
export const isReady = async (save: Locator) =>
  (await save.count()) === 1 && (await save.getAttribute('aria-disabled')) === null

/** Waits for `ready`, as the firewall's check of an edit takes a moment. */
export async function becomesReady(save: Locator, timeout = 2500): Promise<boolean> {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    if (await isReady(save)) return true
    await save.page().waitForTimeout(100)
  }
  return false
}

/** The fields by which a record is edited: a description first, which no check minds. */
const DESCRIPTION = /descr|comment|full name/i

/**
 * Edits the open form so that it can be saved: adds the marker to a text field,
 * else turns a switch. Returns what it edited, or null when nothing it tried
 * made Save ready.
 */
export async function edit(form: Locator, save: Locator): Promise<string | null> {
  const texts = form.locator(
    'input[type=text]:visible:enabled:not([readonly]):not([role=combobox]), textarea:visible:enabled:not([readonly])'
  )
  const labels = await texts.evaluateAll((fields) =>
    fields.map((field) => {
      const { labels, id } = field as HTMLInputElement
      return labels?.[0]?.textContent?.trim() || field.getAttribute('aria-label') || id
    })
  )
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
