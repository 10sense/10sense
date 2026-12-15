import type { ComponentInternalInstance } from 'vue'
import { flushPromises } from '@vue/test-utils'

/**
 * Drives a select field in specs, given its control: the element a
 * `<label for>` points at, or the element of the field's id. A Vuetify select
 * (`SelectField`) renders its options only while its menu is open, teleported
 * and virtually scrolled, so the helpers read its items and set its value
 * through the component; the fields still on vue-multiselect through its DOM.
 */
type Control = Element | null | undefined

const VUETIFY_SELECTS = ['VAutocomplete', 'VSelect', 'VCombobox']

function vuetifySelect(control: Control): ComponentInternalInstance | null {
  const root = control?.closest('.v-autocomplete, .v-select, .v-combobox')
  let instance = (root as { __vueParentComponent?: ComponentInternalInstance } | null)
    ?.__vueParentComponent
  while (instance && !VUETIFY_SELECTS.includes(instance.type.name ?? ''))
    instance = instance.parent ?? undefined
  return instance ?? null
}

type Key = string | ((item: unknown) => unknown)
const read = (item: unknown, key: Key) =>
  typeof key === 'function'
    ? key(item)
    : item !== null && typeof item === 'object'
      ? (item as Record<string, unknown>)[key]
      : item

function itemsOf(select: ComponentInternalInstance) {
  const { items, itemTitle, itemValue } = select.props as {
    items: unknown[]
    itemTitle: Key
    itemValue: Key
  }
  return items.map((item) => ({
    label: String(read(item, itemTitle)),
    value: String(read(item, itemValue)),
  }))
}

async function set(select: ComponentInternalInstance, value: string) {
  select.emit('update:modelValue', value)
  await flushPromises()
}

function box(control: Control): HTMLElement {
  const found = control?.closest<HTMLElement>('.multiselect')
  if (!found) throw new Error('not a select field')
  return found
}

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()

/** Whether the control is a select field. */
export const isSelect = (control: Control): boolean =>
  !!vuetifySelect(control) || !!control?.closest('.multiselect')

/** The label of the chosen option, or '' while nothing is chosen. */
export function chosenLabel(control: Control): string {
  const select = vuetifySelect(control)
  if (select) {
    const value = String(select.props.modelValue ?? '')
    return itemsOf(select).find((item) => item.value === value)?.label ?? ''
  }
  const single = box(control).querySelector('.multiselect__single')
  return single ? text(single) : ''
}

/** The labels of the options, in order. */
export function optionLabels(control: Control): string[] {
  const select = vuetifySelect(control)
  if (select) return itemsOf(select).map((item) => item.label)
  return [...box(control).querySelectorAll('.multiselect__element .multiselect__option')].map(text)
}

/** Chooses the option with this label, as a click would. */
export async function choose(control: Control, label: string) {
  const select = vuetifySelect(control)
  if (select) {
    const item = itemsOf(select).find((option) => option.label === label)
    if (!item) throw new Error(`no option "${label}" in ${optionLabels(control).join(', ')}`)
    return set(select, item.value)
  }
  const option = [
    ...box(control).querySelectorAll<HTMLElement>('.multiselect__element .multiselect__option'),
  ].find((o) => text(o) === label)
  if (!option) throw new Error(`no option "${label}" in ${optionLabels(control).join(', ')}`)
  option.click()
  await flushPromises()
}

const optionsOf = (control: Control) => [
  ...box(control).querySelectorAll<HTMLElement>('.multiselect__element .multiselect__option'),
]

/** The value of the chosen option (its `track-by` key), or '' while nothing is chosen. */
export function chosenValue(control: Control): string {
  const select = vuetifySelect(control)
  if (select) return String(select.props.modelValue ?? '')
  return (
    optionsOf(control).find((o) => o.classList.contains('multiselect__option--selected'))?.dataset
      .key ?? ''
  )
}

/** The values of the options, in order. */
export const optionValues = (control: Control): string[] => {
  const select = vuetifySelect(control)
  if (select) return itemsOf(select).map((item) => item.value)
  return optionsOf(control).map((o) => o.dataset.key ?? '')
}

/** Chooses the option with this value, as a click would. */
export async function chooseValue(control: Control, value: string) {
  const select = vuetifySelect(control)
  if (select) {
    if (!optionValues(control).includes(value))
      throw new Error(`no option of value "${value}" in ${optionValues(control).join(', ')}`)
    return set(select, value)
  }
  const option = optionsOf(control).find((o) => o.dataset.key === value)
  if (!option)
    throw new Error(`no option of value "${value}" in ${optionValues(control).join(', ')}`)
  option.click()
  await flushPromises()
}

/** The position of the chosen option, or -1 while nothing is chosen. */
export function chosenIndex(control: Control): number {
  const select = vuetifySelect(control)
  if (select) return optionValues(control).indexOf(String(select.props.modelValue ?? ''))
  return [...box(control).querySelectorAll('.multiselect__element .multiselect__option')].findIndex(
    (o) => o.classList.contains('multiselect__option--selected')
  )
}

/** Chooses the option at this position, as a click would. */
export async function chooseAt(control: Control, index: number) {
  const select = vuetifySelect(control)
  if (select) {
    const item = itemsOf(select)[index]
    if (!item) throw new Error(`no option at ${index}`)
    return set(select, item.value)
  }
  const option = box(control).querySelectorAll<HTMLElement>(
    '.multiselect__element .multiselect__option'
  )[index]
  if (!option) throw new Error(`no option at ${index}`)
  option.click()
  await flushPromises()
}
