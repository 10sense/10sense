import type { Message } from '@shared/i18n/message'

/**
 * Structural subset of the store's EditorSlice that the drawer reads. Typed
 * here so this component does not depend on src/store/slices.
 */
export interface DetailFormEditor<Detail extends object = object> {
  detail: Detail | null
  loading: boolean
  loadError: Message[] | null
  /** The firewall's text, or a message of the form's own checks. */
  validations: Record<string, string | Message>
  saving: boolean
  saveError: Message[] | null
}
