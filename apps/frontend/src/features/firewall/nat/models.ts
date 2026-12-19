import { bool, defineModel, option, text } from '@/lib/modelSchema'
import { ruleFields } from '../ruleList/ruleModel'

/** A One-to-One NAT rule (Filter.xml `onetoone.rule`), in its dialog's order. */
export const oneToOneModel = defineModel({
  ...ruleFields,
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
  ...ruleFields,
  interface: option(),
  source_net: text(),
  destination_net: text(),
  trackif: option(),
})
