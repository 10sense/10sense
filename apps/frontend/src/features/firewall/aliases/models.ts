import { formatBytes, formatNumber } from '@/lib/format'
import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

/** An alias (Alias.xml), without the counters the firewall adds to it. */
export const aliasModel = defineModel({
  enabled: bool(),
  name: text(),
  type: option(),
  proto: options(),
  categories: options(),
  /** In days, with a fraction for hours: the drawer shows days and hours. */
  updatefreq: text(),
  // AliasContentField: one value per line.
  content: list({ separator: '\n' }),
  path_expression: text(),
  authtype: option(),
  username: text(),
  password: text(),
  interface: option(),
  counters: bool(),
  expire: text(),
  description: text(),
})

/**
 * The types, in upstream's order (the type filter's). `url` is gone from
 * OPNsense 26.7.12, which makes those aliases `urltable`; older ones have it.
 */
export const aliasTypes = [
  'host',
  'network',
  'port',
  'url',
  'urltable',
  'urljson',
  'geoip',
  'networkgroup',
  'mac',
  'asn',
  'dynipv6host',
  'authgroup',
  'internal',
  'external',
] as const

/** Types whose content the firewall fills: the list says "dynamic". */
export const dynamicTypes: readonly string[] = ['internal', 'external', 'authgroup']

/** Types fetched from a URL, which can need authorization. */
export const fetchedTypes: readonly string[] = ['url', 'urltable', 'urljson']

/** Types refreshed on a schedule (`updatefreq`). */
export const refreshedTypes: readonly string[] = ['urltable', 'urljson', 'host']

/** Per-entry statistics, in upstream's column order; `shown` ones are columns at first. */
export const aliasCounters = [
  { key: 'eval_nomatch', shown: false },
  { key: 'eval_match', shown: true },
  { key: 'in_block_p', shown: true },
  { key: 'in_block_b', shown: false },
  { key: 'in_pass_p', shown: true },
  { key: 'in_pass_b', shown: false },
  { key: 'out_block_p', shown: false },
  { key: 'out_block_b', shown: false },
  { key: 'out_pass_p', shown: false },
  { key: 'out_pass_b', shown: false },
] as const
export type AliasCounter = (typeof aliasCounters)[number]['key']

/** A counter as its cell shows it: bytes for the `_b` ones; a dash where pf counts nothing. */
export function counterText(key: AliasCounter, value: number | null): string {
  if (value === null) return '–'
  return key.endsWith('_b') ? formatBytes(value) : formatNumber(value)
}
