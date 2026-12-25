import type { Option } from '@shared/zod/common.dto'

/**
 * What a form gives a field's control: every field wrapper takes these as its
 * props, and a feature's own control of a field should too. `useModelForm`'s
 * binders return them.
 */
export interface FieldBinding<V> {
  id: string
  label: string
  help?: string
  error?: string
  modelValue: V
  'onUpdate:modelValue': (value: V) => void
}

/** The props of `CheckField`. */
export type CheckBinding = FieldBinding<boolean>
/** The props of `TextField` and `TextAreaField`. */
export interface TextBinding extends FieldBinding<string> {
  required: boolean
  valid: boolean
  placeholder?: string
  readonly?: boolean
  /** Digits only, by the field's type in the model's rules. */
  inputmode?: 'numeric' | 'decimal'
}
/** The props of `SelectField`. */
export interface SelectBinding extends FieldBinding<string> {
  required: boolean
  valid: boolean
  placeholder?: string
  options: Option[]
}
/** The props of `TagSelectField`: typed in, or chosen from the options when the field has some. */
export interface TagsBinding extends FieldBinding<string[]> {
  required: boolean
  placeholder?: string
  options?: Option[]
}
/** The props of `MultiSelectField`. */
export interface MultiBinding extends FieldBinding<string[]> {
  required: boolean
  options: Option[]
}
/** The props of `InterfacesField`. */
export interface InterfacesBinding extends MultiBinding {
  placeholder?: string
}
