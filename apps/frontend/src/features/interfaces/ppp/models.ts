import type { LinkType } from '@shared/zod/interfaces/ppp.dto'
import type { Option } from '@shared/zod/common.dto'
import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

/**
 * What a link and a modem have alike (PppForm.php): the description, the
 * credentials and the options of mpd. The compression and MSS options are
 * "disable" flags. The password reads back empty: an empty one on a save keeps
 * the old; `password_set` says whether there is one.
 */
const common = {
  descr: text(),
  username: text(),
  password: text(),
  /** Whether a password is stored: read, never written. */
  password_set: bool({ readonly: true }),
  ondemand: bool(),
  idletimeout: text(),
  vjcomp: bool(),
  tcpmssfix: bool(),
  shortseq: bool(),
  acfcomp: bool(),
  protocomp: bool(),
}

/**
 * A PPPoE, PPTP or L2TP link (PppLink.php), on one network port or more: the
 * values of each port (`portFields`) are lists in the order of `ports`.
 */
export const linkModel = defineModel({
  type: option(),
  ports: options(),
  ...common,
  // PPPoE
  provider: text(),
  hostuniq: text(),
  localip: list(),
  subnet: list(),
  gateway: list(),
  remotenet: list(),
  bandwidth: list(),
  mtu: list(),
  mru: list(),
  mrru: list(),
})
export type LinkField = keyof typeof linkModel

/**
 * A modem (PppModem.php), on one serial device: `port`, whose parameters
 * (`bandwidth` … `mrru`) are its own. `pin_wait` and `connect_timeout` are
 * config.xml's `pin-wait` and `connect-timeout`.
 */
export const modemModel = defineModel({
  port: option(),
  ...common,
  /** Drops the stored password; an empty one keeps it. A modem's is optional. */
  password_clear: bool(),
  phone: text(),
  apn: text(),
  apnum: text(),
  simpin: text(),
  pin_wait: text(),
  initstr: text(),
  connect_timeout: text(),
  bandwidth: text(),
  mtu: text(),
  mru: text(),
  mrru: text(),
})

/** The values that each port of a link has, in the order of `ports`. */
export const portFields = [
  'localip',
  'subnet',
  'gateway',
  'remotenet',
  'bandwidth',
  'mtu',
  'mru',
  'mrru',
] as const satisfies readonly LinkField[]
export type PortField = (typeof portFields)[number]

/** A port's parameters, which a modem's one port has too. */
export const portParameters = ['bandwidth', 'mtu', 'mru', 'mrru'] as const

/** PPTP and L2TP: a tunnel to a server, reached through the port's own network. */
export const isTunnel = (type: string) => type === 'pptp' || type === 'l2tp'

/** The fields of PPPoE only. The others apply to every type of link. */
export const linkApplies = {
  provider: (type: string) => type === 'pppoe',
  hostuniq: (type: string) => type === 'pppoe',
} as const satisfies Partial<Record<LinkField, (type: string) => boolean>>

/** The fields a type of link requires, besides its ports and credentials (PppLink::validate). */
export function linkRequires(type: string, field: LinkField, ondemand: boolean): boolean {
  switch (field) {
    case 'localip':
    case 'gateway':
      return isTunnel(type)
    case 'idletimeout':
      return isTunnel(type) && ondemand
    default:
      return false
  }
}

/** What a new link starts with: PPPoE, the common case. */
export const linkDefaults = { type: 'pppoe' satisfies LinkType } as const

/**
 * The values of a port as it is chosen: a host route each way. Upstream's
 * lists have no empty choice and so start at /0.
 */
export const portDefaults: Partial<Record<PortField, string>> = { subnet: '32', remotenet: '32' }

/** The ports offered, and any of `chosen` that the firewall no longer offers, e.g. a modem unplugged. */
export function withChosen(offered: readonly Option[], chosen: readonly string[]): Option[] {
  const missing = chosen
    .filter((port) => port !== '' && !offered.some((option) => option.value === port))
    .map((port) => ({ value: port, label: port }))
  return [...offered, ...missing]
}

/** The prefix lengths of a link's subnets, as the legacy form offers them. */
export const prefixLengths: readonly string[] = Array.from({ length: 33 }, (_, i) => `${32 - i}`)

/** The phone numbers that the legacy form fills in from a plan: GSM and CDMA networks dial these. */
export const dialNumbers = { gsm: '*99#', cdma: '#777' } as const
