import { flushPromises } from '@vue/test-utils'

/**
 * Drives a `SelectField` (a vue-multiselect) in specs, given its control: the
 * element a `<label for>` points at, or the element of the field's id.
 */
function box(control: Element | null | undefined): HTMLElement {
  const found = control?.closest<HTMLElement>('.multiselect')
  if (!found) throw new Error('not a select field')
  return found
}

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()

/** Whether the control is a select field. */
export const isSelect = (control: Element | null | undefined): boolean =>
  !!control?.closest('.multiselect')

/** The label of the chosen option, or '' while nothing is chosen. */
export function chosenLabel(control: Element | null | undefined): string {
  const single = box(control).querySelector('.multiselect__single')
  return single ? text(single) : ''
}

/** The labels of the options, in order. */
export function optionLabels(control: Element | null | undefined): string[] {
  return [...box(control).querySelectorAll('.multiselect__element .multiselect__option')].map(text)
}

/** Chooses the option with this label, as a click would. */
export async function choose(control: Element | null | undefined, label: string) {
  const option = [
    ...box(control).querySelectorAll<HTMLElement>('.multiselect__element .multiselect__option'),
  ].find((o) => text(o) === label)
  if (!option) throw new Error(`no option "${label}" in ${optionLabels(control).join(', ')}`)
  option.click()
  await flushPromises()
}

const optionsOf = (control: Element | null | undefined) => [
  ...box(control).querySelectorAll<HTMLElement>('.multiselect__element .multiselect__option'),
]

/** The value of the chosen option (its `track-by` key), or '' while nothing is chosen. */
export function chosenValue(control: Element | null | undefined): string {
  return (
    optionsOf(control).find((o) => o.classList.contains('multiselect__option--selected'))?.dataset
      .key ?? ''
  )
}

/** The values of the options, in order. */
export const optionValues = (control: Element | null | undefined): string[] =>
  optionsOf(control).map((o) => o.dataset.key ?? '')

/** Chooses the option with this value, as a click would. */
export async function chooseValue(control: Element | null | undefined, value: string) {
  const option = optionsOf(control).find((o) => o.dataset.key === value)
  if (!option)
    throw new Error(`no option of value "${value}" in ${optionValues(control).join(', ')}`)
  option.click()
  await flushPromises()
}

/** The position of the chosen option, or -1 while nothing is chosen. */
export function chosenIndex(control: Element | null | undefined): number {
  return [...box(control).querySelectorAll('.multiselect__element .multiselect__option')].findIndex(
    (o) => o.classList.contains('multiselect__option--selected')
  )
}

/** Chooses the option at this position, as a click would. */
export async function chooseAt(control: Element | null | undefined, index: number) {
  const option = box(control).querySelectorAll<HTMLElement>(
    '.multiselect__element .multiselect__option'
  )[index]
  if (!option) throw new Error(`no option at ${index}`)
  option.click()
  await flushPromises()
}
