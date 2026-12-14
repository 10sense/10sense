import mitt from 'mitt'
import type { Message } from '@shared/i18n/message'

export interface Notification {
  severity: 'success' | 'info' | 'warning' | 'danger'
  /** Translated when the toast is shown, so it follows the active language. */
  message: Message | Message[]
  /** A later notification with the same id replaces the earlier one. */
  id?: string
}

type AppEvents = {
  'api:unauthorized': void
  /** Plugin mode: the login session is gone, so the user must log in again. */
  'session:lost': void
  /** Multi-admin: the selected instance is gone or disabled. */
  'instance:lost': void
  /** Settings were applied, which can raise or clear a system status message. */
  'system:changed': void
  /** Shown as a toast (see ./toast). */
  notify: Notification
}

export const bus = mitt<AppEvents>()
