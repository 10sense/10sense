import mitt from 'mitt'
import type { Message } from '@shared/i18n/message'

export interface Notification {
  severity: 'success' | 'info' | 'warning' | 'danger'
  /** Translated when the toast is shown, so it follows the active language. */
  message: Message | Message[]
  /** A later notification with the same id replaces the earlier one. */
  id?: string
}

/** A notification about changes to apply (see `notifyPending`). */
export interface PendingNotice {
  /** A save that left changes pending, or how applying them went. */
  kind: 'saved' | 'outcome'
  notification: Notification
}

type AppEvents = {
  'api:unauthorized': void
  /** Plugin mode: the login session is gone, so the user must log in again. */
  'session:lost': void
  /** Multi-admin: the selected instance is gone or disabled. */
  'instance:lost': void
  /** Settings were applied, which can raise or clear a system status message. */
  'system:changed': void
  /**
   * Handled by the app shell, which pushes it into the pending-changes store
   * (see `pendingChanges`), or makes it a toast while nothing is pending.
   */
  'pending:notice': PendingNotice
  /** Shown as a toast (see ./toast). */
  notify: Notification
}

export const bus = mitt<AppEvents>()
