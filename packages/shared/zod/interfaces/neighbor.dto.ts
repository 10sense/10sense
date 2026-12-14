import { z } from 'zod'

const text = z.string().catch('')

/**
 * neighbor_settings/search_item: the static ARP/NDP entries. `origin` is
 * `manual` for those added here; others come from plugins (NeighborField) and
 * cannot be edited.
 */
export const NeighborSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      etheraddr: text,
      ipaddress: text,
      descr: text,
      origin: text,
    })
  ),
})
