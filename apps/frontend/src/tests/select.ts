import type { ComponentInternalInstance } from 'vue'
import { flushPromises } from '@vue/test-utils'

/**
 * Drives a select field in specs, given its control: the element a
 * `<label for>` points at, or the element of the field's id. A Vuetify select
 * (`SelectField`) renders its options only while its menu is open, teleported
 * and virtually scrolled, so the helpers read its items and set its value
 * through the component.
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
  return items
    .filter((item) => (item as { type?: string } | null)?.type !== 'subheader')
    .map((item) => ({
      label: String(read(item, itemTitle)),
      value: String(read(item, itemValue)),
    }))
}

async function set(select: ComponentInternalInstance, value: string) {
  select.emit('update:modelValue', value)
  await flushPromises()
}

/** Whether the control is a select field. */
export const isSelect = (control: Control): boolean => !!vuetifySelect(control)

function selectOf(control: Control): ComponentInternalInstance {
  const select = vuetifySelect(control)
  if (!select) throw new Error('not a select field')
  return select
}

/** The value of the chosen option, or '' while nothing is chosen. */
export const chosenValue = (control: Control): string =>
  String(selectOf(control).props.modelValue ?? '')

/** The label of the chosen option, or '' while nothing is chosen. */
export function chosenLabel(control: Control): string {
  const value = chosenValue(control)
  return itemsOf(selectOf(control)).find((item) => item.value === value)?.label ?? ''
}

/** The labels of the options, in order. */
export const optionLabels = (control: Control): string[] =>
  itemsOf(selectOf(control)).map((item) => item.label)

/** The values of the options, in order. */
export const optionValues = (control: Control): string[] =>
  itemsOf(selectOf(control)).map((item) => item.value)

/** The position of the chosen option, or -1 while nothing is chosen. */
export const chosenIndex = (control: Control): number =>
  optionValues(control).indexOf(chosenValue(control))

/** Chooses the option with this label, as a click would. */
export async function choose(control: Control, label: string) {
  const item = itemsOf(selectOf(control)).find((option) => option.label === label)
  if (!item) throw new Error(`no option "${label}" in ${optionLabels(control).join(', ')}`)
  return set(selectOf(control), item.value)
}

/** Chooses the option with this value, as a click would. */
export async function chooseValue(control: Control, value: string) {
  if (!optionValues(control).includes(value))
    throw new Error(`no option of value "${value}" in ${optionValues(control).join(', ')}`)
  return set(selectOf(control), value)
}

/** Chooses the option at this position, as a click would. */
export async function chooseAt(control: Control, index: number) {
  const item = itemsOf(selectOf(control))[index]
  if (!item) throw new Error(`no option at ${index}`)
  return set(selectOf(control), item.value)
}
