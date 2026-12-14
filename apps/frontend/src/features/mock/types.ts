import type { Component } from 'vue'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { RowStatus } from '@/features/app/components/table/status'

/** A choice with an explicit selection: one value (select) or several (multi-select). */
export interface MockChoice {
  options: string[]
  selected: string | string[]
}

/** A multi-line text input. */
export interface MockTextarea {
  textarea: string
}

/** A free-form list of values. */
export interface MockTokens {
  tokens: string[]
}

export interface MockPassword {
  password: string
}

/**
 * A field's control and sample value: text (string), checkbox (boolean), select
 * (string[], first is chosen), or one of the kinds above.
 */
export type MockValue =
  | string
  | boolean
  | string[]
  | MockChoice
  | MockTextarea
  | MockTokens
  | MockPassword

/** A form field in full, such as one of an upstream form. */
export interface MockFormField {
  /** The model field name, to fill in by (see `fill`). */
  key: string
  label: string
  value: MockValue
  help?: string
  placeholder?: string
  readonly?: boolean
  /** Shown only in advanced mode. */
  advanced?: boolean
}

/** A form field; the short form is a label, a value and the help text. */
export type MockField = [label: string, value: MockValue, help?: string] | MockFormField

/** The cards of a form, before sample values are filled in. */
export type MockForm = { title: string; fields: MockFormField[] }[]

/** The confirmation popover an action asks in before it runs. */
export interface MockConfirm {
  title: string
  message: string
  /** The proceed button; defaults to "Proceed". */
  proceed?: string
}

/**
 * A button that does nothing, unless it has a `to`. A plain string is a secondary button; `toggle`
 * makes it a switch instead, with that initial state.
 */
export type MockAction =
  | string
  | {
      label: string
      /** Destructive: drawn as danger. */
      danger?: boolean
      confirm?: MockConfirm
      disabled?: boolean
      /** Goes to this path. */
      to?: string
    }
  | { label: string; toggle: boolean }

/** A short message box, optionally with buttons. */
export interface MockNotice {
  text: string
  variant?: 'info' | 'warning' | 'danger' | 'secondary'
  actions?: MockAction[]
}

export interface MockCard {
  title: string
  /** In a drawer, the tab this card is on. Cards without one join the first tab. */
  tab?: string
  /** A sentence under the title. */
  description?: string
  notice?: MockNotice
  /** Read-only values. */
  info?: [label: string, value: string][]
  fields?: MockField[]
  /** A read-only table, below the fields. */
  table?: { columns: string[]; rows: string[][] }
  /** Read-only preformatted text, such as command output. */
  output?: string
  /** A static sample component, for what fields cannot show (a diff, a log). */
  component?: Component
  /** Buttons that do nothing yet. */
  actions?: MockAction[]
  /** Destructive operations: a danger zone; on a page, below the Save button. */
  danger?: boolean
}

/** A state of the page other than the one the sample data shows. */
export interface MockState {
  /** When the page is in this state. */
  when: string
  /** What the page shows then. */
  notice?: MockNotice
  component?: Component
}

/** Sample content of one page or tab. Empty means not designed yet. */
export interface MockView {
  /** Shown above the content. */
  notice?: MockNotice
  cards?: MockCard[]
  /** Rows may hold more cells than there are columns; the rest are for the drawer. */
  table?: { columns: string[]; rows: string[][] }
  /** Shown when the table has no rows. */
  emptyText?: string
  /** The dot before the row's first cell. */
  rowStatus?: (row: string[]) => RowStatus
  /**
   * A select above the table that filters it by a column. With `multiple`,
   * several values, of one or more columns: a row matches one value per column.
   */
  filter?: { label: string; column: number } | { label: string; multiple: true; columns: number[] }
  /** A working text search over the table. */
  search?: boolean
  /** Shows the bar for saved changes that are not applied yet. */
  pending?: boolean
  /** Primary action(s), next to the tabs. */
  create?: string | string[]
  /** The tab's Save button below its cards (card forms: Save also applies). */
  save?: string
  /** A refresh button, next to the tabs. */
  refresh?: boolean
  /** Other page actions, next to the tabs. */
  actions?: MockAction[]
  /** The create action opens a drawer with these cards, at `<list>/create`. */
  createDrawer?: () => MockCard[]
  /** Table rows open a drawer with these cards. */
  drawer?: (row: string[]) => MockCard[]
  /** The row's id in the drawer's URL; the first cell by default. */
  rowId?: (row: string[]) => string
  /** The drawer's title; the row's id by default. */
  drawerTitle?: (row: string[]) => string
  /** The "Remove" button in the drawer's danger zone, with its confirmation. */
  remove?: { label: string; title: string; message: string }
  /** The drawer has nothing to save: it shows Close instead of Cancel and Save. */
  drawerReadOnly?: boolean | ((row: string[]) => boolean)
  /** A working view, or a static sample component shown after the sample content. */
  component?: Component
  /** Other states of the page, shown as samples below it. */
  states?: MockState[]
}

export interface MockTab extends MockView {
  id: string
  label: string
  /** The tab is real: its routes are the feature's own (e.g. `features/vpn/routes.ts`). */
  implemented?: boolean
}

/** A tier 1 item. Its URL is `/<section>/<id>[/<tab>]`. */
export interface MockSectionPage extends MockView {
  id: string
  label: string
  icon: IconDefinition
  tabs?: MockTab[]
  /** External link instead of a page. */
  href?: string
  /**
   * The page is real: it is in the section's navigation, but its routes are
   * the feature's own (e.g. `features/services/routes.ts`).
   */
  implemented?: boolean
}

export interface MockSection {
  /** The tier 0 section id. */
  id: string
  label: string
  groups: { heading?: string; pages: MockSectionPage[] }[]
}

export const table = (columns: string[], ...rows: string[][]) => ({ columns, rows })

/** The id of a table row in the drawer's URL. */
export const mockRowId = (view: MockView, row: string[]) => view.rowId?.(row) ?? row[0] ?? ''

/**
 * A create drawer from an edit drawer: without read-only values, without
 * danger cards, and without the cards named in `drop` (default "Remove").
 */
export const createCards = (cards: MockCard[], drop: string[] = []) =>
  cards
    .filter((card) => !card.danger && ![...drop, 'Remove'].includes(card.title))
    .map((card) => ({ ...card, info: undefined }))

/** Whether a card has anything to show: it may hold advanced fields only. */
export const hasContent = (card: MockCard, advanced: boolean) =>
  advanced ||
  !card.fields?.length ||
  card.fields.some((field) => Array.isArray(field) || !field.advanced)

export const hasAdvanced = (cards: MockCard[]) =>
  cards.some((card) => card.fields?.some((field) => !Array.isArray(field) && field.advanced))

type Sample = string | boolean | string[]

function fillValue(field: MockFormField, sample: Sample): MockValue {
  const { key, value } = field
  const wrong = () => new Error(`The sample value of "${key}" does not fit its field.`)
  if (typeof value === 'boolean' || typeof value === 'string') {
    if (typeof sample !== typeof value) throw wrong()
    return sample
  }
  if (Array.isArray(value)) throw wrong()
  if ('options' in value) {
    if (Array.isArray(sample) !== Array.isArray(value.selected)) throw wrong()
    if (typeof sample === 'boolean') throw wrong()
    if ([sample].flat().some((s) => !value.options.includes(s))) throw wrong()
    return { ...value, selected: sample }
  }
  if ('tokens' in value) {
    if (!Array.isArray(sample)) throw wrong()
    return { tokens: sample }
  }
  if (typeof sample !== 'string') throw wrong()
  return 'textarea' in value ? { textarea: sample } : { password: sample }
}

/**
 * A form's cards with sample values by field key, without the fields in `omit`
 * (which upstream's dialog hides for the record).
 */
export function fill(
  form: MockForm,
  samples: Record<string, Sample> = {},
  omit: string[] = []
): MockCard[] {
  const known = form.flatMap((card) => card.fields.map((f) => f.key))
  const unknown = [...Object.keys(samples), ...omit].filter((key) => !known.includes(key))
  if (unknown.length) throw new Error(`The form has no field "${unknown.join('", "')}".`)
  // A Map, as upstream has a field named "constructor".
  const values = new Map(Object.entries(samples))
  return form
    .map((card) => ({
      ...card,
      fields: card.fields
        .filter((f) => !omit.includes(f.key))
        .map((f) => {
          const sample = values.get(f.key)
          return sample === undefined ? f : { ...f, value: fillValue(f, sample) }
        }),
    }))
    .filter((card) => card.fields.length > 0)
}
