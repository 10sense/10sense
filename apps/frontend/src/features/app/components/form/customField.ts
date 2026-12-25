import type { ModelField, ModelValues } from '@/lib/model/wire'

/** What `ModelFields` gives the caller's control of a `custom` field. */
export interface CustomFieldProps {
  field: ModelField
  /** The control's element id. */
  id: string
  /** A `custom` field's value is a string. */
  value: string
  label: string
  help?: string
  required: boolean
  valid: boolean
  error?: string
  update: (value: string) => void
  /** The record's values: what the control may depend on, e.g. a mode. */
  values: ModelValues
}
