import { defineModel, text } from '@/lib/modelSchema'

/** A static ARP or NDP entry as the model stores it (Neighbor.xml), in the order of dialogNeighbor.xml. */
export const neighborModel = defineModel({
  etheraddr: text(),
  ipaddress: text(),
  descr: text(),
})
