import { bool, defineModel, option, text } from '@/lib/model/schema'

/**
 * A virtual IP (Vip.xml), in the order of dialogVip.xml. `network` is the
 * model's subnet and its bits in one, as the controller merges and splits them.
 */
export const vipModel = defineModel({
  mode: option(),
  interface: option(),
  network: text(),
  gateway: text(),
  peer: text(),
  peer6: text(),
  noexpand: bool(),
  nobind: bool(),
  password: text(),
  vhid: text(),
  advbase: text(),
  advskew: text(),
  nosync: bool(),
  descr: text(),
})
