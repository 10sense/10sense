import type { PppType } from '@shared/zod/interfaces/ppp.dto'
import { bool, defineModel, list, option, options, text } from '@/lib/modelSchema'

/**
 * A point-to-point link, as the plugin's `ppps` gives it (see Ppps.php): the
 * legacy interfaces_ppps_edit.php's form, with `pin_wait` and
 * `connect_timeout` for its `pin-wait` and `connect-timeout`. Which of these a
 * type has is `appliesTo`.
 *
 * The values of each link (`linkFields`) are lists in the order of `ports`.
 * The password reads back empty: an empty one on a save keeps the old.
 */
export const pppModel = defineModel({
  type: option(),
  ports: options(),
  descr: text(),
  username: text(),
  password: text(),
  /** Whether a password is stored: read, never written. */
  password_set: bool({ readonly: true }),
  /** Drops the stored password; an empty one keeps it. Only a modem's is optional. */
  password_clear: bool(),
  // PPPoE
  provider: text(),
  hostuniq: text(),
  // A modem (PPP)
  phone: text(),
  apn: text(),
  apnum: text(),
  simpin: text(),
  pin_wait: text(),
  initstr: text(),
  connect_timeout: text(),
  // Each link: its addresses (not a modem's), then its parameters
  localip: list(),
  subnet: list(),
  gateway: list(),
  remotenet: list(),
  bandwidth: list(),
  mtu: list(),
  mru: list(),
  mrru: list(),
  // Advanced: the options of mpd. The compression and MSS ones are "disable" flags.
  ondemand: bool(),
  idletimeout: text(),
  vjcomp: bool(),
  tcpmssfix: bool(),
  shortseq: bool(),
  acfcomp: bool(),
  protocomp: bool(),
})

export type PppField = keyof typeof pppModel

/** The values that each port of a link has, in the order of `ports`. */
export const linkFields = [
  'localip',
  'subnet',
  'gateway',
  'remotenet',
  'bandwidth',
  'mtu',
  'mru',
  'mrru',
] as const satisfies readonly PppField[]
export type LinkField = (typeof linkFields)[number]

const modem = (type: string) => type === 'ppp'
const tunnel = (type: string) => type === 'pptp' || type === 'l2tp'

/** Where each field applies, by type. The others are not shown, checked or sent. */
export const appliesTo: Record<PppField, (type: string) => boolean> = {
  type: () => true,
  ports: () => true,
  descr: () => true,
  username: () => true,
  password: () => true,
  password_set: () => true,
  password_clear: modem,
  provider: (type) => type === 'pppoe',
  hostuniq: (type) => type === 'pppoe',
  phone: modem,
  apn: modem,
  apnum: modem,
  simpin: modem,
  pin_wait: modem,
  initstr: modem,
  connect_timeout: modem,
  localip: (type) => !modem(type),
  subnet: (type) => !modem(type),
  gateway: (type) => !modem(type),
  remotenet: (type) => !modem(type),
  bandwidth: () => true,
  mtu: () => true,
  mru: () => true,
  mrru: () => true,
  ondemand: () => true,
  idletimeout: () => true,
  vjcomp: () => true,
  tcpmssfix: () => true,
  shortseq: () => true,
  acfcomp: () => true,
  protocomp: () => true,
}

/** The fields the firewall requires of a type, besides `ports` (Ppps::validate). */
export function requiredOf(type: string, field: PppField, ondemand: boolean): boolean {
  switch (field) {
    case 'phone':
      return modem(type)
    case 'username':
    case 'password':
      return !modem(type)
    case 'localip':
    case 'gateway':
      return tunnel(type)
    case 'idletimeout':
      return tunnel(type) && ondemand
    default:
      return false
  }
}

/** What a new link starts with. PPPoE, the common case; the legacy form starts with a modem. */
export const pppDefaults = { type: 'pppoe' satisfies PppType } as const

/** The prefix lengths of a link's subnets, as the legacy form offers them. */
export const prefixLengths: readonly string[] = Array.from({ length: 33 }, (_, i) => `${32 - i}`)

/** The phone numbers that the legacy form fills in from a plan: GSM and CDMA networks dial these. */
export const dialNumbers = { gsm: '*99#', cdma: '#777' } as const
