import { expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

/** Types into a field, as a user would. */
export async function typeInto(control: Element | null, value: string) {
  if (!control) throw new Error('no field to type into')
  const input = control as HTMLInputElement | HTMLTextAreaElement
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

/** Waits until the firewall has checked the last edit: until then Save waits too. */
export async function verified() {
  // For Save to show the edit.
  await flushPromises()
  await vi.waitFor(
    () => {
      const labels = [...document.querySelectorAll('button[type=submit]')].map((b) => b.textContent)
      expect(labels.join()).not.toContain('Verifying…')
    },
    { timeout: 4000 }
  )
}

/** The form's Save button, whatever its label says now. */
export const saveButton = () => document.querySelector<HTMLButtonElement>('button[type=submit]')!

/** Whether Save looks disabled: no edits, a failed check or a save that runs. Not while it verifies. */
export const isHeld = () =>
  saveButton().getAttribute('aria-disabled') === 'true' &&
  saveButton().classList.contains('v-btn--disabled')

/** Why the form cannot be saved, as Save is described; '' when nothing is wrong. */
export const saveHint = () =>
  document.getElementById(saveButton().getAttribute('aria-describedby') ?? '')?.textContent ?? ''

/** The hint while a check fails, the form's own or the firewall's. */
export const INVALID_HINT =
  'To save, correct the fields that show a message and fill in the fields marked with an asterisk.'
