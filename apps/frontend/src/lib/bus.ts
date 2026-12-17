import mitt from 'mitt'
import type { Message } from '@shared/i18n/message'

export interface Notification {
  severity: 'success' | 'info' | 'warning' | 'danger'
  /** Translated when the toast is shown, so it follows the active language. */
  message: Message | Message[]
  /** A later notification with the same id replaces the earlier one. */
  id?: string
  /** A button beside Dismiss, such as Retry; pressing it also dismisses the toast. */
  action?: { label: Message; run: () => unknown }
}

/** A notification about changes to apply (see `notifyPending`). */
export interface PendingNotice {
  /** A save that left changes pending, or how applying them went. */
  kind: 'saved' | 'outcome'
  notification: Notification
}

/**
 * Why the firewall's API cannot be reached: the browser has no network, the
 * firewall did not answer (or not in time), or a proxy on the way answered
 * for it (a 502, 503 or 504, or the multi-admin backend's `firewall_unreachable`).
 */
export type OutageCause = 'offline' | 'unreachable' | 'timeout' | 'gateway'

type AppEvents = {
  'api:unauthorized': void
  /**
   * The firewall's API stopped answering (see ./apiRetry). Reads wait and are
   * sent again; the app shell covers the page until `api:restored`.
   */
  'api:unreachable': { cause: OutageCause }
  /** The next check of an outage: `nextAt` (epoch ms), or null while one runs. */
  'api:retrying': { attempt: number; nextAt: number | null }
  /** The firewall answers again, and what waited has been sent. */
  'api:restored': void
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
