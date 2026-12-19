import { bool, defineModel, options, text } from '@/lib/modelSchema'

/** An interface group (Group.xml, groupEdit.xml). */
export const groupModel = defineModel({
  ifname: text(),
  members: options(),
  sequence: text(),
  nogroup: bool(),
  descr: text(),
})
