import type { RowStatus } from '@/features/app/components/table/status'
import { msg, text as verbatim, type Message } from '@shared/i18n/message'

// The status recordsets pass the backend scripts' values through: strings or
// numbers, and keys that may be missing.

type Wire = string | number | boolean | null | undefined

/** The value as text, empty when missing. */
export const text = (value: Wire) => (value === null || value === undefined ? '' : String(value))

/** A name from OpenVPN's status, which writes "UNDEF" for a client without one. */
export const openvpnName = (value: Wire) => (value === 'UNDEF' ? '' : text(value))

/** The value as a number, or null when missing or no number. */
export function count(value: Wire): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/** A time in seconds since 1970, in milliseconds. */
export function epoch(value: Wire): number | null {
  const seconds = count(value)
  return seconds && seconds > 0 ? seconds * 1000 : null
}

/** A time given as seconds ago, in milliseconds since 1970. */
export function since(value: Wire, now: number): number | null {
  const seconds = count(value)
  return seconds === null ? null : now - seconds * 1000
}

/** A comma-separated list (" , " in IPsec's, "," in WireGuard's). */
export const list = (value: Wire) =>
  text(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

/** The states a status row is in. */
export const states = {
  online: { severity: 'success', label: msg('vpn.status.states.online') },
  offline: { severity: 'danger', label: msg('vpn.status.states.offline') },
  stale: { severity: 'warning', label: msg('vpn.status.states.stale') },
  running: { severity: 'success', label: msg('vpn.status.states.running') },
  stopped: { severity: 'danger', label: msg('vpn.status.states.stopped') },
  connected: { severity: 'success', label: msg('vpn.status.states.connected') },
  disconnected: { severity: 'danger', label: msg('vpn.status.states.disconnected') },
} as const satisfies Record<string, RowStatus>

const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

/** An OpenVPN session or route type: "server" and "client" are translated, others shown as sent. */
export function openvpnType(value: string): Message {
  if (value === 'server') return msg('vpn.status.openvpn.types.server')
  if (value === 'client') return msg('vpn.status.openvpn.types.client')
  return verbatim(capitalized(value))
}
