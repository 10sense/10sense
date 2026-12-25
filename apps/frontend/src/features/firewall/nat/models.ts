import { bool, defineModel, option, options, text } from '@/lib/model/schema'
import { ruleOptions, ruleOrganization } from '../ruleList/ruleModel'

/** A One-to-One NAT rule (Filter.xml `onetoone.rule`), in its dialog's order. */
export const oneToOneModel = defineModel({
  ...ruleOrganization,
  ...ruleOptions,
  interface: option(),
  type: option(),
  external: text(),
  source_not: bool(),
  source_net: text(),
  destination_not: bool(),
  destination_net: text(),
  natreflection: option(),
})

/** An NPTv6 rule (Filter.xml `npt.rule`), in its dialog's order. */
export const nptModel = defineModel({
  ...ruleOrganization,
  ...ruleOptions,
  interface: option(),
  source_net: text(),
  destination_net: text(),
  trackif: option(),
})

/** A Source NAT rule (Filter.xml `snatrules.rule`), in its dialog's order. */
export const sourceNatModel = defineModel({
  ...ruleOrganization,
  ...ruleOptions,
  nosync: bool(),
  interface: option(),
  ipprotocol: option(),
  protocol: option(),
  source_not: bool(),
  source_net: text(),
  source_port: text(),
  destination_not: bool(),
  destination_net: text(),
  destination_port: text(),
  target: text(),
  target_port: text(),
  poolopts: option(),
  poolopts_sourcehashkey: text(),
  staticnatport: bool(),
  'endpoint-independent': bool(),
  nonat: bool(),
  tag: text(),
  tagged: text(),
})

/**
 * A Destination NAT rule (DNat.xml `rule`), in its dialog's order. Its own
 * names: `disabled` rather than `enabled`, `category`, `descr`, and nested
 * source and destination.
 */
export const dnatModel = defineModel({
  disabled: bool(),
  sequence: text(),
  category: options(),
  descr: text(),
  interface: options(),
  ipprotocol: option(),
  protocol: option(),
  'source.not': bool(),
  'source.network': text(),
  'source.port': text(),
  'destination.not': bool(),
  'destination.network': text(),
  'destination.port': text(),
  target: text(),
  'local-port': text(),
  poolopts: option(),
  nordr: bool(),
  nosync: bool(),
  natreflection: option(),
  tag: text(),
  tagged: text(),
  pass: option(),
  ...ruleOptions,
})
