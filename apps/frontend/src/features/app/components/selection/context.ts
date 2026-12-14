import type { InjectionKey } from 'vue'
import type { SelectionSlice } from '@/store/slices'

/** The part of a store's `selectionSlice` that the selection controls use. */
export type Selection = Pick<
  SelectionSlice<unknown>,
  'managing' | 'ids' | 'allSelected' | 'someSelected' | 'set' | 'setAll'
>

/** Given by `SelectableList` to `SelectAll` and `SelectItem`. */
export interface SelectionContext {
  selection: () => Selection
  isSelected: (key: string) => boolean
  toggle: (key: string) => void
  /** Id of an item's checkbox, for a `<label for>`. */
  checkboxId: (key: string) => string
}

export const selectionKey: InjectionKey<SelectionContext> = Symbol('SelectableList')
