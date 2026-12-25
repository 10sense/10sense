import { isIp } from './validation/net'

/**
 * The question that an address raises where it is shown, one per use case of
 * context intelligence (docs/features/context-intelligence.md in 10sense-dev):
 *
 * - `address`: who is this, and what is it doing? The default.
 * - `blocked-connection`: why was this blocked?
 * - `vpn-peer`: why is this tunnel or peer down?
 * - `where-used`: what breaks if I change this?
 * - `ids-alert`: which device is this alert about?
 * - `gateway`: what depends on this gateway?
 */
export type AddressContextName =
  | 'address'
  | 'blocked-connection'
  | 'vpn-peer'
  | 'where-used'
  | 'ids-alert'
  | 'gateway'

/**
 * What the screen that shows an address knows about it. An absent fact is
 * unknown there. Only facts about the address itself: not the interface a
 * packet passed, nor the rule or the other end of a connection.
 */
export interface AddressContext {
  name: AddressContextName
  /** From DHCP, reverse DNS or a DNS answer: the device may have chosen it. */
  hostname?: string
  mac?: string
  /** The maker of the network card, from the MAC address. */
  vendor?: string
  /** The DHCP client identifier; for DHCPv6 the DUID. */
  clientId?: string
  /** The interface the address is on, as the screen names it: to show, not to join by. */
  interfaceName?: string
  /** Who it logged in as (a user or certificate name), or its configured IKE ID. */
  identity?: string
  /** What the firewall's configuration calls it, e.g. the tunnel or WireGuard peer. */
  description?: string
}

/** A fact about an address as its card shows it: `key` is its label's, in the catalog. */
export interface AddressFact {
  key: 'hostname' | 'description' | 'identity' | 'interface' | 'mac' | 'vendor' | 'client_id'
  value: string
}

type Facts = Omit<AddressContext, 'name'>

/**
 * A context with the facts that are there: stores say '' for none and null
 * while a lookup runs. A hostname that is only an IP, with a zone or not, is
 * none; any other loses the dot that DNS ends names with.
 *
 * Name each fact, never spread a record: they may be copied out of the app.
 */
export function addressContext(
  name: AddressContextName,
  facts: { [K in keyof Facts]: string | null | undefined }
): AddressContext {
  const hostname = facts.hostname?.replace(/\.$/, '')
  const known = {
    ...facts,
    hostname: hostname && !isIp(hostname.replace(/%.*$/, '')) ? hostname : '',
  }
  return { name, ...Object.fromEntries(Object.entries(known).filter(([, value]) => value)) }
}

/**
 * The one IP address in what `IpAddressLabel` shows, to look it up by: without
 * its port, zone or full-length prefix, and IPv6 in its short form, as the
 * firewall's tables have it (Suricata writes it in full). null for a network
 * or a name.
 */
export function singleIp(text: string): string | null {
  const ip = text
    .trim()
    .toLowerCase()
    .replace(/%[^/\]]*/, '')
    .replace(/^\[(.+)\](:\d+)?$/, '$1')
    .replace(/^([\d.]+):\d+$/, '$1')
    .replace(/^([\d.]+)\/32$/, '$1')
    .replace(/^(.*:.*)\/128$/, '$1')
  if (!isIp(ip)) return null
  return ip.includes(':') ? new URL(`http://[${ip}]`).hostname.slice(1, -1) : ip
}
