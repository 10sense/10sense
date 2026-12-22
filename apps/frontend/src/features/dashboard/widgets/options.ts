import type { ParseKeys } from 'i18next'
import type { Option } from '@shared/zod/common.dto'

/**
 * A widget's options, as upstream's `getWidgetOptions` declares them: one
 * entry per key of the instance's `widget` config, by upstream's key names, so
 * a choice made in either GUI shows in the other. `WidgetOptionsDialog`
 * renders any such schema.
 */
export type WidgetOption =
  | {
      type: 'select'
      label: ParseKeys
      choices: Choices
      default: string | ((choices: Option[]) => string)
    }
  | {
      type: 'select_multiple'
      label: ParseKeys
      choices: Choices
      default: string[] | ((choices: Option[]) => string[])
    }
  | {
      /**
       * A select whose choices depend on the value of another (upstream's
       * `dependsOn` with `optionsByValue`): its value is the first of them
       * unless it is one of them.
       */
      type: 'select_dependent'
      label: ParseKeys
      dependsOn: string
      choicesByValue: () => Promise<Record<string, Option[]>>
    }
  | { type: 'text' | 'textarea'; label: ParseKeys; default: string }
  | { type: 'checkbox'; label: ParseKeys; default: boolean }

/** Fixed choices, or the firewall's (gateways, interfaces, sensors). */
type Choices = Option[] | (() => Promise<Option[]>)

export type WidgetOptions = Record<string, WidgetOption>

/** An option with its choices at hand and its default worked out. */
export type ResolvedOption = WidgetOption & {
  choices?: Option[]
  /** Of a dependent select: its choices for each value of the option it depends on. */
  choicesFor?: Record<string, Option[]>
  value: string | string[] | boolean
}

export type ResolvedOptions = Record<string, ResolvedOption>

/** `choices` for options whose choices come from the firewall: loaded once for all of them. */
export async function resolveOptions(options: WidgetOptions): Promise<ResolvedOptions> {
  const entries = await Promise.all(
    Object.entries(options).map(async ([key, option]) => {
      if (option.type === 'select_dependent') {
        // Its value follows from the other's: see `optionValues`.
        return [key, { ...option, choicesFor: await option.choicesByValue(), value: '' }] as const
      }
      if (option.type !== 'select' && option.type !== 'select_multiple') {
        return [key, { ...option, value: option.default }] as const
      }
      const choices = typeof option.choices === 'function' ? await option.choices() : option.choices
      const value = typeof option.default === 'function' ? option.default(choices) : option.default
      return [key, { ...option, choices, value }] as const
    })
  )
  return Object.fromEntries(entries) as ResolvedOptions
}

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && value.length === 0) ||
  (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)

/**
 * What an option is set to, by upstream's BaseWidget.getWidgetConfig: the
 * stored value, unless it is empty, or a multiple choice none of whose values
 * is still a choice; then the default.
 */
export function optionValue(option: ResolvedOption, stored: unknown): ResolvedOption['value'] {
  if (isEmpty(stored)) return option.value
  if (option.type === 'select_multiple') {
    const values = new Set(option.choices?.map((choice) => choice.value))
    if (!Array.isArray(stored) || !stored.some((value) => values.has(String(value)))) {
      return option.value
    }
  }
  return stored as ResolvedOption['value']
}

/** A dependent select's value: what is stored when it is one of `choices`, else the first. */
export function dependentValue(choices: Option[], stored: unknown): string {
  return choices.some(({ value }) => value === stored) ? String(stored) : (choices[0]?.value ?? '')
}

/** The choices of a dependent select for the values of the others. */
export const dependentChoices = (option: ResolvedOption, values: Record<string, unknown>) =>
  option.type === 'select_dependent'
    ? (option.choicesFor?.[String(values[option.dependsOn] ?? '')] ?? [])
    : []

/** The whole config of an instance as upstream's widget reads it. */
export function optionValues(options: ResolvedOptions, stored: Record<string, unknown>) {
  const values: Record<string, unknown> = Object.fromEntries(
    Object.entries(options).map(([key, option]) => [key, optionValue(option, stored[key])])
  )
  for (const [key, option] of Object.entries(options)) {
    if (option.type === 'select_dependent') {
      values[key] = dependentValue(dependentChoices(option, values), stored[key])
    }
  }
  return values
}

/**
 * `optionValue` in a widget: its choices are fixed, or come from the data the
 * widget shows (the gateways it lists).
 */
export function readOption(option: WidgetOption, stored: unknown, choices?: Option[]) {
  // Its choices for the value the widget read for the other option.
  if (option.type === 'select_dependent') return dependentValue(choices ?? [], stored)
  if (option.type !== 'select' && option.type !== 'select_multiple') {
    return optionValue({ ...option, value: option.default }, stored)
  }
  const known = choices ?? (Array.isArray(option.choices) ? option.choices : [])
  const value = typeof option.default === 'function' ? option.default(known) : option.default
  return optionValue({ ...option, choices: known, value } as ResolvedOption, stored)
}
