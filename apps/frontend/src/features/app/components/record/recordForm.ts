import type { DetailFormEditor } from '../detailForm'

/** What `RecordForm` reads of a `useRecordForm`. */
export interface RecordFormFrame {
  /** null until the record has loaded. */
  draft: object | null
  invalid: boolean
  pending: boolean
  editor: DetailFormEditor
  closeTo: string
  id(part: string): string
  save(): Promise<void>
}
