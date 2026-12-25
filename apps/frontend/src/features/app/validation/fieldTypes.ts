import { msg, type Message } from '@shared/i18n/message'
import type { FieldRule } from '@shared/api/modelRules'
import { isDomain, isIp, type AddressFamily } from './net'

// What a value must look like by upstream's field type (models/OPNsense/Base/
// FieldTypes), checked on values that are not empty. A type without an entry
// is left to the firewall.

type Check = (value: string, rule: FieldRule) => Message | null

const flag = (rule: FieldRule, name: string, fallback: boolean): boolean => {
  const value = rule.options?.[name]
  return value === undefined ? fallback : value.trim().toUpperCase() === 'Y'
}

/** The entries of a field that holds several (upstream's BaseSetField), else the value. */
const entries = (value: string, rule: FieldRule): string[] =>
  value.split(rule.options?.FieldSeparator ?? ',').map((entry) => entry.trim())

/** A list's first invalid entry, or the value's own message when it holds one entry. */
function eachEntry(value: string, rule: FieldRule, check: (entry: string) => Message | null) {
  const list = entries(value, rule)
  for (const entry of list) {
    const failed = check(entry)
    if (failed) return list.length > 1 ? msg('app.validation.list_item', { value: entry }) : failed
  }
  return null
}

function range({ min, max }: FieldRule, value: number): Message | null {
  if (min !== undefined && max !== undefined && (value < min || value > max)) {
    return msg('app.validation.range', { min, max })
  }
  if (min !== undefined && value < min) return msg('app.validation.at_least', { min })
  if (max !== undefined && value > max) return msg('app.validation.at_most', { max })
  return null
}

const integer: Check = (value, rule) =>
  /^-?\d+$/.test(value) ? range(rule, Number(value)) : msg('app.validation.integer')

const numeric: Check = (value, rule) =>
  /^-?\d+(\.\d+)?$/.test(value) ? range(rule, Number(value)) : msg('app.validation.number')

/** TextField: spaces, line breaks and control characters as allowed, then the mask. */
function text(allow: { spaces: boolean; newlines: boolean; special: boolean }): Check {
  return (value, rule) => {
    if (!flag(rule, 'AllowSpaces', allow.spaces) && /[ \t]/.test(value)) {
      return msg('app.validation.no_spaces')
    }
    if (!flag(rule, 'AllowNewlines', allow.newlines) && /[\r\n]/.test(value)) {
      return msg('app.validation.one_line')
    }
    if (!flag(rule, 'AllowSpecial', allow.special) && /[\0\v\f]/.test(value)) {
      return msg('app.validation.format')
    }
    return null
  }
}

const description: Check = (value, rule) =>
  text({ spaces: true, newlines: false, special: false })(value, rule) ??
  ([...value].length > 255 ? msg('app.validation.too_long', { max: 255 }) : null)

const network: Check = (value, rule) => {
  if (flag(rule, 'WildcardEnabled', true) && value === 'any') return null
  const family = (rule.options?.AddressFamily?.toLowerCase() ?? null) as AddressFamily
  const maskAllowed = flag(rule, 'NetMaskAllowed', true)
  const maskRequired = flag(rule, 'NetMaskRequired', false)
  const message = !maskAllowed
    ? msg('app.validation.ip')
    : maskRequired
      ? msg('app.validation.network_required')
      : family === 'ipv4'
        ? msg('app.validation.ipv4')
        : family === 'ipv6'
          ? msg('app.validation.ipv6')
          : msg('app.validation.network')
  return eachEntry(value, rule, (entry) => {
    const [address = '', bits, ...rest] = entry.split('/')
    if (rest.length > 0) return message
    if (bits === undefined) return maskRequired || !isIp(address, family) ? message : null
    const max = address.includes(':') ? 128 : 32
    const valid = maskAllowed && /^\d+$/.test(bits) && Number(bits) <= max && isIp(address, family)
    return valid ? null : message
  })
}

const hostname: Check = (value, rule) => {
  const ipAllowed = flag(rule, 'IpAllowed', true)
  const message = ipAllowed ? msg('app.validation.hostname_or_ip') : msg('app.validation.hostname')
  return eachEntry(value, rule, (entry) => {
    let name = entry
    if (flag(rule, 'FqdnWildcardAllowed', false) && name.startsWith('*.')) name = name.slice(2)
    else if (flag(rule, 'ZoneRootAllowed', false) && name.startsWith('@.')) name = name.slice(2)
    if (flag(rule, 'ZoneRootAllowed', false) && name === '@') return null
    if (flag(rule, 'HostWildcardAllowed', false) && name === '*') return null
    const ip = isIp(name)
    if (ip) return ipAllowed ? null : message
    const valid = isDomain(name, !flag(rule, 'IsDNSName', false)) && !/[\s/*]/.test(name)
    return valid ? null : message
  })
}

const port: Check = (value, rule) => {
  // Aliases are names of the firewall's own: only it knows them.
  if (flag(rule, 'EnableAlias', false)) return null
  const ranges = flag(rule, 'EnableRanges', false)
  const named = flag(rule, 'EnableWellKnown', false)
  const message = ranges ? msg('app.validation.port_range') : msg('app.validation.port')
  const isPort = (text: string) => /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= 65535
  return eachEntry(value, rule, (entry) => {
    if (isPort(entry)) return null
    if (named && /^[a-z][a-z0-9-]*$/i.test(entry)) return null
    const [from = '', to = '', ...rest] = entry.split('-')
    const isRange = ranges && rest.length === 0 && isPort(from) && isPort(to)
    return isRange && Number(from) < Number(to) ? null : message
  })
}

/**
 * The keyboard a touch device shows for a field of the rule's type: digits for
 * one that only takes a number. None for a number that may be negative, as
 * those keyboards have no minus sign, nor for a port that may be a range, a
 * name or an alias.
 */
export function inputModeOf(rule: FieldRule): 'numeric' | 'decimal' | undefined {
  const signed = rule.min !== undefined && rule.min < 0
  switch (rule.type) {
    case 'IntegerField':
    case 'AutoNumberField':
      return signed ? undefined : 'numeric'
    case 'NumericField':
      return signed ? undefined : 'decimal'
    case 'PortField': {
      const wider = ['EnableAlias', 'EnableRanges', 'EnableWellKnown', 'AsList']
      return wider.some((name) => flag(rule, name, false)) ? undefined : 'numeric'
    }
    default:
      return undefined
  }
}

export const fieldTypes: Readonly<Record<string, Check>> = {
  IntegerField: integer,
  NumericField: numeric,
  AutoNumberField: integer,
  TextField: text({ spaces: true, newlines: true, special: true }),
  StrictTextField: text({ spaces: false, newlines: false, special: false }),
  DescriptionField: description,
  NetworkField: network,
  HostnameField: hostname,
  PortField: port,
}
