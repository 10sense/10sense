// Reads a wg-quick configuration file, and derives the public key that the
// firewall needs stored beside an instance's private key.
import { msg, text as verbatim, type Message } from '@shared/i18n/message'

/** A problem with the pasted text, for the user: `reason` is a catalog message. */
export class ConfigError extends Error {
  constructor(readonly reason: Message) {
    super('key' in reason ? reason.key : reason.text)
  }
}

export interface ParsedPeer {
  pubkey: string
  psk: string
  allowedIps: string[]
  host: string
  port: string
  keepalive: string
}

export interface ParsedConfig {
  privkey: string
  address: string[]
  port: string
  mtu: string
  dns: string[]
  /** "Table = off": the file asks for no routes. */
  noRoutes: boolean
  peers: ParsedPeer[]
  /** Settings the firewall has no place for, as written. */
  ignored: Message[]
}

const list = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

const withMask = (address: string) =>
  address.includes('/') ? address : `${address}/${address.includes(':') ? 128 : 32}`

const isIp = (value: string) => /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:.]*)$/i.test(value)

/** Throws a ConfigError when the text isn't usable. */
export function parseWireguardConfig(text: string): ParsedConfig {
  const config: ParsedConfig = {
    privkey: '',
    address: [],
    port: '',
    mtu: '',
    dns: [],
    noRoutes: false,
    peers: [],
    ignored: [],
  }
  let section: 'interface' | 'peer' | null = null
  let peer: ParsedPeer | undefined

  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim()
    if (!line) continue
    const header = /^\[(\w+)\]$/.exec(line)?.[1]?.toLowerCase()
    if (header === 'interface') {
      section = 'interface'
      continue
    }
    if (header === 'peer') {
      section = 'peer'
      peer = { pubkey: '', psk: '', allowedIps: [], host: '', port: '', keepalive: '' }
      config.peers.push(peer)
      continue
    }
    const equals = line.indexOf('=')
    if (!section || equals < 1)
      throw new ConfigError(msg('vpn.import.parse.unexpected_line', { line }))
    const key = line.slice(0, equals).trim().toLowerCase()
    const value = line.slice(equals + 1).trim()

    if (section === 'interface') {
      if (key === 'privatekey') config.privkey = value
      else if (key === 'address') config.address.push(...list(value).map(withMask))
      else if (key === 'listenport') config.port = value
      else if (key === 'mtu') config.mtu = value
      else if (key === 'dns') {
        for (const entry of list(value)) {
          // Search domains share the line; the firewall takes addresses only.
          if (isIp(entry)) config.dns.push(entry)
          else config.ignored.push(msg('vpn.import.parse.dns_search_domain', { domain: entry }))
        }
      } else if (key === 'table' && value.toLowerCase() === 'off') config.noRoutes = true
      else config.ignored.push(verbatim(line))
    } else if (peer) {
      if (key === 'publickey') peer.pubkey = value
      else if (key === 'presharedkey') peer.psk = value
      else if (key === 'allowedips') peer.allowedIps.push(...list(value).map(withMask))
      else if (key === 'persistentkeepalive') peer.keepalive = value === 'off' ? '' : value
      else if (key === 'endpoint') {
        const parts = /^(?:\[(.+)\]|([^:]+)):(\d+)$/.exec(value)
        if (!parts) throw new ConfigError(msg('vpn.import.parse.bad_endpoint', { value }))
        peer.host = parts[1] ?? parts[2]!
        peer.port = parts[3]!
      } else config.ignored.push(verbatim(line))
    }
  }

  if (!config.privkey) throw new ConfigError(msg('vpn.import.parse.no_private_key'))
  if (config.peers.length === 0) throw new ConfigError(msg('vpn.import.parse.no_peer'))
  if (config.peers.some((p) => !p.pubkey))
    throw new ConfigError(msg('vpn.import.parse.no_public_key'))
  return config
}

/** Whether installing the peers' routes would take over the default route. */
export const routesEverything = (config: ParsedConfig) =>
  config.peers.some((p) => p.allowedIps.some((a) => a.endsWith('/0')))

// PKCS #8 wrapping of a raw X25519 private key.
const PKCS8_PREFIX = [48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 110, 4, 34, 4, 32]

export async function publicKeyOf(privkey: string): Promise<string> {
  let raw: string
  try {
    raw = atob(privkey)
  } catch {
    raw = ''
  }
  if (raw.length !== 32) throw new ConfigError(msg('vpn.import.parse.bad_private_key'))
  const der = new Uint8Array([...PKCS8_PREFIX, ...Array.from(raw, (c) => c.charCodeAt(0))])
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'X25519' }, true, ['deriveBits'])
  // The JWK of a private key carries the public one, in base64url.
  const { x } = await crypto.subtle.exportKey('jwk', key)
  const base64 = x!.replace(/-/g, '+').replace(/_/g, '/')
  return base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
}
