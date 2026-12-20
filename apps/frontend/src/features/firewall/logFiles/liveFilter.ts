import type { RowColor } from '@/features/app/components/table/status'
import type { FirewallLogEntry } from '@shared/zod/firewall/log.dto'

/** A filter log entry as the Live View shows it. */
export interface LiveEntry {
  /** Its `__digest__`. */
  id: string
  /** In ms: the firewall's local time, read as the browser's. NaN when unreadable. */
  time: number
  /** Every field of the entry, as text (`interface` is the device, e.g. vtnet0). */
  fields: Readonly<Record<string, string>>
}

export function toLiveEntry(entry: FirewallLogEntry): LiveEntry {
  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(entry)) {
    if (typeof value === 'string' || typeof value === 'number') fields[key] = String(value)
  }
  return { id: entry.__digest__, time: Date.parse(entry.__timestamp__), fields }
}

/** An address with its port, if any, as upstream writes it: `ip:port`, `[ip]:port` for IPv6. */
export function hostPort(entry: LiveEntry, side: 'src' | 'dst', host = entry.fields[side] ?? '') {
  const port = entry.fields[`${side}port`]
  if (!port) return host
  return entry.fields.ipversion === '6' && host.includes(':')
    ? `[${host}]:${port}`
    : `${host}:${port}`
}

/**
 * An entry's fields as filters see them: with the host names of its
 * addresses, when they are looked up (`srchostname`, `dsthostname`).
 */
export function entryFields(
  entry: LiveEntry,
  names: ReadonlyMap<string, string | null> | null
): Readonly<Record<string, string>> {
  if (!names) return entry.fields
  return {
    ...entry.fields,
    srchostname: names.get(entry.fields.src ?? '') ?? '',
    dsthostname: names.get(entry.fields.dst ?? '') ?? '',
  }
}

/** The colour of an action, as upstream's rows: passed, translated (NAT), blocked. */
export function actionColor(action: string | undefined) {
  if (action === 'pass') return 'success'
  if (action === 'block') return 'error'
  return action === 'nat' || action === 'rdr' || action === 'binat' ? 'info' : undefined
}

/** An entry's row tint, by its action as upstream colours its rows; none for others. */
export function actionRowColor(action: string | undefined): RowColor | undefined {
  const color = actionColor(action)
  return color === 'error' ? 'danger' : color
}

/** What a filter can look at, as upstream's Live View offers it. */
export const filterFields = [
  'action',
  'interface',
  'dir',
  '__timestamp__',
  'src',
  'srchostname',
  'srcport',
  'dst',
  'dsthostname',
  'dstport',
  '__addr__',
  '__port__',
  'protoname',
  'label',
  'rid',
  'tcpflags',
] as const
export type FilterField = (typeof filterFields)[number]

/** A field's catalog key: upstream's own fields are `__name__`, keys are snake_case. */
export type FieldKey<F extends FilterField = FilterField> = F extends `__${infer K}__` ? K : F
export const fieldKey = <F extends FilterField>(field: F) =>
  field.replace(/^__|__$/g, '') as FieldKey<F>

/** Upstream's: contains (a pattern), is, does not contain, is not. */
export const operators = ['~', '=', '!~', '!='] as const
export type Operator = (typeof operators)[number]
/** An operator's catalog key. */
export const operatorKeys = {
  '~': 'contains',
  '=': 'is',
  '!~': 'not_contains',
  '!=': 'is_not',
} as const satisfies Record<Operator, string>

export interface LiveFilter {
  field: FilterField
  operator: Operator
  value: string
}

/** The fields a combined field looks at. */
const combined: Partial<Record<FilterField, readonly string[]>> = {
  __addr__: ['src', 'dst'],
  __port__: ['srcport', 'dstport'],
}

const negated = (operator: Operator) => operator.startsWith('!')

/** A value against one filter, as upstream: a case-insensitive pattern, or the whole value. */
function test(text: string, { operator, value }: LiveFilter): boolean {
  if (operator === '=' || operator === '!=') {
    const same = text.toLowerCase() === value.toLowerCase()
    return operator === '=' ? same : !same
  }
  let pattern: RegExp
  try {
    pattern = new RegExp(value, 'i')
  } catch {
    // Not a pattern: nothing contains it.
    return operator === '!~'
  }
  return pattern.test(text) !== (operator === '!~')
}

/**
 * Whether an entry's fields (with its host names, `srchostname` and
 * `dsthostname`) pass a filter. A combined field passes when either of its
 * fields does; negated, when both do.
 */
export function passes(fields: Readonly<Record<string, string>>, filter: LiveFilter): boolean {
  const keys = combined[filter.field] ?? [filter.field]
  const results = keys.map((key) => test(fields[key] ?? '', filter))
  return negated(filter.operator) ? results.every(Boolean) : results.some(Boolean)
}

/**
 * Whether an entry shows: it holds the search (in any field), and passes all
 * the filters, or with `any` one of them.
 */
export function shows(
  fields: Readonly<Record<string, string>>,
  filters: readonly LiveFilter[],
  any: boolean,
  search: string
): boolean {
  const needle = search.trim().toLowerCase()
  if (needle && !Object.values(fields).some((value) => value.toLowerCase().includes(needle)))
    return false
  if (filters.length === 0) return true
  return any
    ? filters.some((filter) => passes(fields, filter))
    : filters.every((filter) => passes(fields, filter))
}

/** The fields that hold host names, known only once they are looked up. */
const nameFields: ReadonlySet<FilterField> = new Set(['srchostname', 'dsthostname'])

/**
 * The entries whose host names are worth looking up: those that could show
 * once the names are known. The search and the filters on names are left
 * out, as a name could pass them; with `any`, a name could pass any entry.
 * Without either, these are the entries shown.
 */
export function lookupCandidates(
  entries: readonly LiveEntry[],
  filters: readonly LiveFilter[],
  any: boolean
): readonly LiveEntry[] {
  const known = filters.filter(({ field }) => !nameFields.has(field))
  if (any && known.length < filters.length) return entries
  return entries.filter((entry) => shows(entry.fields, known, any, ''))
}

/** A filter as text, as upstream keeps it: `src~10.0.0`. */
export const filterText = ({ field, operator, value }: LiveFilter) => `${field}${operator}${value}`

/** A filter from its text, or null for text that is not one. */
export function parseFilter(text: string): LiveFilter | null {
  const match = /^([a-z_]+?)(!=|!~|=|~)(.*)$/s.exec(text)
  if (!match) return null
  const [, field, operator, value] = match
  if (!filterFields.includes(field as FilterField)) return null
  return { field: field as FilterField, operator: operator as Operator, value: value ?? '' }
}

/** The filters of a template, as the firewall keeps them (`Lvtemplate`). */
export interface TemplateBody {
  filters: string
  /** `1` for match any. */
  or: '0' | '1'
}

/**
 * Filters as a template keeps them: their texts, separated by commas. Null
 * when a value holds a comma, which the firewall would split it at.
 */
export function toTemplate(
  filters: readonly LiveFilter[],
  any: boolean,
  /** Texts of filters that are none of ours, kept as they are. */
  kept: readonly string[] = []
): TemplateBody | null {
  if (filters.some(({ value }) => value.includes(','))) return null
  return { filters: [...filters.map(filterText), ...kept].join(','), or: any ? '1' : '0' }
}

/**
 * A template's filters, read as upstream reads them: its older
 * `interface_name` is `interface`. `unread` holds the texts of the filters
 * that are none of ours, such as upstream's combined fields
 * (`src or dst~10.0.0`), so that an update keeps them.
 */
export function fromTemplate(text: string): { filters: LiveFilter[]; unread: string[] } {
  const filters: LiveFilter[] = []
  const unread: string[] = []
  for (const item of text.split(',').filter(Boolean)) {
    const filter = parseFilter(item.replace(/^interface_name(?=!=|!~|=|~)/, 'interface'))
    if (filter) filters.push(filter)
    else unread.push(item)
  }
  return { filters, unread }
}

/** Whether two sets of filters are the same, in any order. */
export function sameFilters(a: readonly LiveFilter[], b: readonly LiveFilter[]): boolean {
  const texts = new Set(a.map(filterText))
  return a.length === b.length && b.every((filter) => texts.has(filterText(filter)))
}
