import type { Message } from '@shared/i18n/message'

/**
 * Structural subset of the store's EditorSlice that the drawer reads. Typed
 * here so this component does not depend on src/store/slices.
 */
export interface DrawerEditor<Detail extends object = object> {
  detail: Detail | null
  loading: boolean
  loadError: Message[] | null
  /** The last load was refused, for a missing privilege. */
  denied?: boolean
  /** The firewall's text, or a message of the form's own checks. */
  validations: Record<string, string | Message>
  saving: boolean
  saveError: Message[] | null
}

/**
 * The props of `FormDrawer` that a form's script provides, with its `submit`
 * handler: bound with `v-bind`, as `useRecordForm().drawer`. The caller adds the
 * title and the rest.
 */
export interface FormDrawerBinding {
  closeTo: string
  formId: string
  editor: DrawerEditor
  /** Loads the record again after a failed load. */
  retry: () => unknown
  saveDisabled: boolean
  saveHint: string | undefined
  clean: boolean
  verifying: boolean
  ready: boolean
  onSubmit: () => void
}
