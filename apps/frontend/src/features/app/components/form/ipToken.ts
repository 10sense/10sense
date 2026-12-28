import type { ParseKeys } from 'i18next'
import { msg, type Message } from '@shared/i18n/message'

/** Parsing, validation and merging of address or subnet tokens (see IpField.vue). */
export interface IpRules {
  /** Tokens are subnets: a bare address gets a host prefix. */
  subnets: boolean
  ipv4: boolean
  ipv6: boolean
  /** Accept host names as well as addresses. */
  hostnames?: boolean
  /** Words accepted as they are, besides addresses. */
  keywords?: readonly string[]
}

export type ParsedIp = { ok: true; value: string } | { ok: false; message: Message }

export const anyNetworks = [
  { value: '0.0.0.0/0', label: 'app.ip_field.any_ipv4', family: 'ipv4' },
  { value: '::/0', label: 'app.ip_field.any_ipv6', family: 'ipv6' },
] as const satisfies { value: string; label: ParseKeys; family: 'ipv4' | 'ipv6' }[]

const octet = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)'
const ipv4Pattern = new RegExp(`^${octet}(\\.${octet}){3}$`)

const isIpv4 = (text: string) => ipv4Pattern.test(text)

// At least one letter, so that a mistyped IPv4 address isn't taken for a name.
const hostnamePattern = /^(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)*$/i

function isIpv6(text: string): boolean {
  // The character check keeps the URL parser from seeing anything but an address.
  if (!text.includes(':') || !/^[0-9a-f:.]+$/i.test(text)) return false
  try {
    new URL(`http://[${text}]`)
    return true
  } catch {
    return false
  }
}

export function parseIp(text: string, rules: IpRules): ParsedIp {
  const fail = (key: ParseKeys): ParsedIp => ({ ok: false, message: msg(key) })
  if (rules.keywords?.includes(text.trim())) return { ok: true, value: text.trim() }
  if (rules.hostnames && hostnamePattern.test(text.trim())) {
    return { ok: true, value: text.trim() }
  }
  const [address = '', prefix, ...rest] = text.trim().split('/')
  const v4 = isIpv4(address)

  if (rest.length || (!v4 && !isIpv6(address))) return fail('app.ip_field.errors.invalid_address')
  if (v4 && !rules.ipv4) return fail('app.ip_field.errors.ipv4_not_allowed')
  if (!v4 && !rules.ipv6) return fail('app.ip_field.errors.ipv6_not_allowed')

  if (!rules.subnets) {
    return prefix === undefined
      ? { ok: true, value: address }
      : fail('app.ip_field.errors.subnets_not_allowed')
  }
  // A bare address is a single host: /32, or /128 for IPv6.
  const max = v4 ? 32 : 128
  if (prefix === undefined) return { ok: true, value: `${address}/${max}` }
  if (!/^(0|[1-9]\d{0,2})$/.test(prefix) || Number(prefix) > max) {
    return fail('app.ip_field.errors.invalid_prefix')
  }
  return { ok: true, value: `${address}/${prefix}` }
}

/**
 * The pieces of `text` between spaces and commas: the valid ones as the tokens
 * they become, the rejected ones as typed.
 */
export function splitTokens(text: string, rules: IpRules): { valid: string[]; rejected: string[] } {
  const valid: string[] = []
  const rejected: string[] = []
  for (const piece of text.split(/[\s,]+/).filter(Boolean)) {
    const parsed = parseIp(piece, rules)
    if (parsed.ok) valid.push(parsed.value)
    else rejected.push(piece)
  }
  return { valid, rejected }
}

/** Adds tokens to the current ones, each once; without `multiple` the last one replaces them. */
export function mergeTokens(
  current: readonly string[],
  added: readonly string[],
  multiple: boolean
): string[] {
  if (!added.length) return [...current]
  return multiple ? [...new Set([...current, ...added])] : added.slice(-1)
}
