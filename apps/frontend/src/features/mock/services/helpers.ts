import { msg, text } from '@shared/i18n/message'
import type { RowStatus, Severity } from '@/features/app/components/table/status'
import type { MockView } from '../types'

/** The dot of a row that can be turned off: its last (hidden) cell is "on" or "off". */
export const onOff = (row: string[]): RowStatus =>
  row[row.length - 1] === 'off'
    ? { severity: 'secondary', label: msg('vpn.record_list.status.disabled') }
    : { severity: 'success', label: msg('vpn.record_list.status.enabled') }

export const isOn = (row: string[]) => row[row.length - 1] !== 'off'

/** A dot that shows one of the row's own cells. */
export const dot =
  (column: number, severities: Record<string, Severity>) =>
  (row: string[]): RowStatus => ({
    severity: severities[row[column] ?? ''] ?? 'secondary',
    label: text(row[column] ?? ''),
  })

/** The "Remove" link of a record drawer. */
export const removal = (noun: string): MockView['remove'] => ({
  label: `Remove ${noun}`,
  title: `Remove this ${noun}?`,
  message: 'The change takes effect once you apply it.',
})

/** The cells of a list as a field's values: "a, b" is two values, "–" none. */
export const list = (cell = '') => (cell === '–' || cell === '' ? [] : cell.split(', '))

/** A cell as a text field's value. */
export const plain = (cell = '') => (cell === '–' ? '' : cell)
