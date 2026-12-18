import type { Message } from '@shared/i18n/message'

/** State of a list row, shown as a coloured dot plus hidden text. */
export type Severity = 'success' | 'warning' | 'danger' | 'secondary'

/** A severity's theme colour, e.g. for a `v-status-chip`; none for `secondary` (grey). */
export const severityColor = (
  severity: Severity | string | null | undefined
): string | undefined =>
  severity === 'danger' ? 'error' : severity === 'secondary' || !severity ? undefined : severity

/** Colour of a whole list row (see `rowColorClass`); `error` is the strongest. */
export type RowColor = 'success' | 'info' | 'warning' | 'danger' | 'error'

/** A row colour as Vuetify classes: the text in the theme colour, `error` a solid background. */
export const rowColorClass = (color: RowColor): string =>
  color === 'error' ? 'bg-error' : `text-${color === 'danger' ? 'error' : color}`

export interface RowStatus {
  severity: Severity
  /** Text for the tooltip and screen readers, e.g. "Online". */
  label: Message
}
