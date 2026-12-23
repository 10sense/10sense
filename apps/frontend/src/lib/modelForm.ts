import { z } from 'zod'
import { OptionListSchema, optionsOf, selectedListOf, type Option } from '@shared/zod/common.dto'

/**
 * Forms of upstream model fields, described once: how a field reads back from a
 * `get` endpoint, how it is written to a `set` endpoint, and which control
 * `ModelFields` draws for it. Keys are model paths below the record or
 * settings node, such as `general.port` or `hostname`.
 */

/**
 * - `check`: BooleanField, "0" or "1".
 * - `text`, `number`, `textarea`: plain values; `password` hides what is typed.
 * - `select`: one value of an OptionList.
 * - `multi`: several values of an OptionList, as checkboxes.
 * - `interfaces`: a `multi` of interfaces, as interface badges.
 * - `choices`: a `multi` with many options, as tags chosen from a searchable list.
 * - `tags`: several values, typed in (AsList fields, CSV text fields).
 */
export type ModelFieldKind =
  | 'check'
  | 'text'
  | 'password'
  | 'number'
  | 'textarea'
  | 'select'
  | 'multi'
  | 'interfaces'
  | 'choices'
  | 'tags'
  | 'custom'

export interface ModelField {
  key: string
  kind: ModelFieldKind
  /** Shown only in advanced mode, as upstream's `<advanced>true</advanced>`. */
  advanced?: boolean
  /**
   * Shown but not edited, as upstream's `info` fields: e.g. a device name the
   * firewall assigns. Never written back nor checked.
   */
  readonly?: boolean
  /**
   * Not in every release of the firewall: without it in the answer, the form
   * neither shows nor writes it.
   */
  optional?: boolean
  /**
   * A `check` over an OptionField of two values instead of a BooleanField:
   * checked is `on`, unchecked `off`.
   */
  option?: { on: string; off: string }
  /**
   * A `check` of a BooleanField that turns something off ("Disable …"): the form
   * says what is on, so it is checked while the firewall has "0".
   */
  inverted?: boolean
  /** What joins the values of a `tags` field, a comma by default; e.g. `'\n'` (AliasContentField). */
  separator?: string
  /**
   * Where the help points for more, as a link under it: its text is the
   * catalog's `help_link`. Upstream links there from the help text.
   */
  helpUrl?: string
}

export type ModelValue = boolean | string | string[]
export type ModelValues = Record<string, ModelValue>
export type ModelOptions = Record<string, Option[]>

export interface ModelData {
  values: ModelValues
  /** The options of `select`, `multi`, `interfaces` and `choices` fields. */
  options: ModelOptions
}

function valueAt(node: unknown, path: string): unknown {
  let value = node
  for (const part of path.split('.')) {
    value =
      value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined
  }
  return value
}

/** Several values: an OptionList of what is chosen, or a string joined by `separator`. */
function listOf(raw: unknown, separator = ','): string[] {
  if (typeof raw === 'string') return raw.split(separator).filter(Boolean)
  if (raw === undefined || raw === null) return []
  return selectedListOf(OptionListSchema.parse(raw))
}

/** Reads the fields of a model node, as `get` returns it. Throws when one does not parse. */
export function readModel(node: unknown, fields: readonly ModelField[]): ModelData {
  const values: ModelValues = {}
  const options: ModelOptions = {}
  for (const { key, kind, optional, option, inverted = false, separator } of fields) {
    const raw = valueAt(node, key)
    if (optional && raw === undefined) continue
    switch (kind) {
      case 'check':
        values[key] = option
          ? selectedListOf(OptionListSchema.parse(raw ?? {}))[0] === option.on
          : (raw === '1') !== inverted
        break
      case 'select': {
        const list = OptionListSchema.parse(raw ?? {})
        options[key] = optionsOf(list)
        // The "None" entry of an optional field is the key ''.
        values[key] =
          Object.entries(list).find(([, o]) => o.selected === 1 || o.selected === true)?.[0] ?? ''
        break
      }
      case 'multi':
      case 'interfaces':
      case 'choices': {
        const list = OptionListSchema.parse(raw ?? {})
        options[key] = optionsOf(list).filter((o) => o.value !== '')
        values[key] = selectedListOf(list)
        break
      }
      case 'tags':
        values[key] = listOf(raw, separator)
        break
      default:
        values[key] = typeof raw === 'string' ? raw : ''
    }
  }
  return { values, options }
}

/** The fields as a `set` endpoint takes them: nested by key, booleans "0"/"1", lists as CSV. */
/**
 * A value as the firewall receives it: a boolean as `1`/`0` (or the option's; `inverted`, `0`/`1`),
 * a list joined by commas (or its `separator`).
 */
export function wireValue(
  value: ModelValue,
  { option, inverted, separator = ',' }: Pick<ModelField, 'option' | 'inverted' | 'separator'>
): string {
  const [on, off] = option ? [option.on, option.off] : inverted ? ['0', '1'] : ['1', '0']
  return typeof value === 'boolean' ? (value ? on : off) : [value].flat().join(separator)
}

export function writeModel(
  values: ModelValues,
  fields: readonly ModelField[]
): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  for (const field of fields) {
    const { key } = field
    const value = values[key]
    if (value === undefined || field.readonly) continue
    const wire = wireValue(value, field)
    const parts = key.split('.')
    let node = body
    for (const part of parts.slice(0, -1)) {
      node = (node[part] ??= {}) as Record<string, unknown>
    }
    node[parts[parts.length - 1]!] = wire
  }
  return body
}

/** The node of a `get` response, e.g. `host` of `{ host: { ... } }`. Throws when it is missing. */
export function nodeOf(response: unknown, node: string): Record<string, unknown> {
  const value = z.record(z.string(), z.unknown()).parse(response)[node]
  return z.record(z.string(), z.unknown()).parse(value)
}

/**
 * Fields under one heading of a long form, as upstream's form XML groups them
 * with `header` entries or tabs. The caller names the group by `id`.
 */
export interface FieldGroup {
  id: string
  fields: readonly ModelField[]
  /** Starts a card of its own, with the groups after it until the next such group. */
  card?: boolean
}

/** The fields of all groups, in order. */
export const groupFields = (groups: readonly FieldGroup[]) => groups.flatMap((g) => g.fields)
