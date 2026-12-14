import type { Message } from '@shared/i18n/message'

/** State of a list row, shown as a coloured dot plus hidden text. */
export type Severity = 'success' | 'warning' | 'danger' | 'secondary'

/** Background of a whole list row (`row-<colour>` in main.css); `error` is the strongest. */
export type RowColor = 'success' | 'info' | 'warning' | 'danger' | 'error'

export interface RowStatus {
  severity: Severity
  /** Text for the tooltip and screen readers, e.g. "Online". */
  label: Message
}
