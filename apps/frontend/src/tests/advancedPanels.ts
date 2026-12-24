import { expect } from 'vitest'
import { nextTick } from 'vue'
import type { EditorSlice } from '@/store/slices'

/** The panel of advanced fields (`AdvancedFields`) around a control. */
export const panelOf = (control: Element) => control.closest('.v-expansion-panel')!
/** The button in the panel's title. */
export const toggle = (panel: Element) =>
  panel.querySelector<HTMLButtonElement>('button.v-expansion-panel-title')!
export const isOpen = (panel: Element) => toggle(panel).getAttribute('aria-expanded') === 'true'

/**
 * Each field in the open drawer's panels is one its panel knows of: a message
 * on it keeps the panel open. `count` is how many there are.
 */
export async function expectListedFields<Form, Detail>(
  editor: EditorSlice<Form, Detail>,
  idPrefix: string,
  count: number
) {
  const keys = Object.keys((editor.detail as { form: object }).form).filter((key) =>
    document.getElementById(`${idPrefix}-${key}`)?.closest('.v-expansion-panel')
  )
  expect(keys).toHaveLength(count)
  for (const key of keys) {
    editor.validations = { [key]: 'Not that.' }
    await nextTick()
    const panel = panelOf(document.getElementById(`${idPrefix}-${key}`)!)
    expect(toggle(panel).getAttribute('aria-disabled'), key).toBe('true')
  }
}
