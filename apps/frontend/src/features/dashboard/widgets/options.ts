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
  | { type: 'text' | 'textarea'; label: ParseKeys; default: string }
  | { type: 'checkbox'; label: ParseKeys; default: boolean }

/** Fixed choices, or the firewall's (gateways, interfaces, sensors). */
type Choices = Option[] | (() => Promise<Option[]>)

export type WidgetOptions = Record<string, WidgetOption>

/** An option with its choices at hand and its default worked out. */
export type ResolvedOption = WidgetOption & {
  choices?: Option[]
  value: string | string[] | boolean
}

export type ResolvedOptions = Record<string, ResolvedOption>

/** `choices` for options whose choices come from the firewall: loaded once for all of them. */
export async function resolveOptions(options: WidgetOptions): Promise<ResolvedOptions> {
  const entries = await Promise.all(
    Object.entries(options).map(async ([key, option]) => {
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

/** The whole config of an instance as upstream's widget reads it. */
export function optionValues(options: ResolvedOptions, stored: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(options).map(([key, option]) => [key, optionValue(option, stored[key])])
  )
}

/**
 * `optionValue` in a widget: its choices are fixed, or come from the data the
 * widget shows (the gateways it lists).
 */
export function readOption(option: WidgetOption, stored: unknown, choices?: Option[]) {
  if (option.type !== 'select' && option.type !== 'select_multiple') {
    return optionValue({ ...option, value: option.default }, stored)
  }
  const known = choices ?? (Array.isArray(option.choices) ? option.choices : [])
  const value = typeof option.default === 'function' ? option.default(known) : option.default
  return optionValue({ ...option, choices: known, value } as ResolvedOption, stored)
}
