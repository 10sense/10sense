import mitt from 'mitt'
import type { Message } from '@shared/i18n/message'

export interface Notification {
  severity: 'success' | 'info' | 'warning' | 'danger'
  /** Translated when the toast is shown, so it follows the active language. */
  message: Message | Message[]
  /**
   * A later notification with the same id replaces an earlier one that still
   * waits to be shown. One that is on screen stays, next to the later one.
   */
  id?: string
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
   * The firewall's API stopped answering (see ./apiOutage). Reads wait and are
   * sent again; the app shell covers the page until `api:restored`.
   */
  'api:unreachable': { cause: OutageCause }
  /** The next check of an outage: `nextAt` (epoch ms), or null while one runs. */
  'api:retrying': { attempt: number; nextAt: number | null }
  /**
   * The firewall answers again after an outage, and what waited is sent. Once
   * more after a request that was under way then has failed (see ./apiOutage).
   */
  'api:restored': void
  /**
   * A request timed out although the firewall answers: the connection is too
   * slow for it (see ./apiOutage). For the connection's state only; nothing
   * loads again on it.
   */
  'api:slow': void
  /**
   * A plugin endpoint answered 404: the os-10sense plugin is missing or out of
   * date. The app shell covers the app until the user reloads.
   */
  'plugin:missing': void
  /** Plugin mode: the login session is gone, so the user must log in again. */
  'session:lost': void
  /** Plugin mode: a user has logged in, and the app may show its pages. */
  'session:started': void
  /** Multi-admin: the selected instance is gone or disabled. */
  'instance:lost': void
  /** A restart or shutdown that the firewall accepted (power, firmware, restore). */
  'instance:reboot': void
  /** After 'instance:reboot': the firewall answers and has finished booting. */
  'instance:up': void
  /** Settings were applied, which can raise or clear a system status message. */
  'system:changed': void
  /**
   * A slice failed at something the user started, and holds the error (see
   * features/app/actionFailures): notified, unless a component shows it.
   */
  'action:failed': { action: object; message: Message[] }
  /** Shown as a toast (see ./toast). */
  notify: Notification
}

export const bus = mitt<AppEvents>()

/** Resolves with the next event of `type` (mitt has no `once`). */
export function once<Key extends keyof AppEvents>(type: Key): Promise<AppEvents[Key]> {
  return new Promise((resolve) => {
    const handler = (event: AppEvents[Key]) => {
      bus.off(type, handler)
      resolve(event)
    }
    bus.on(type, handler)
  })
}
