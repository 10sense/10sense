import { z } from 'zod'

const text = z.string().catch('')

/**
 * hostdiscovery/service/search: the hosts hostwatch saw, from its database
 * (`hostwatch dump_full`). `interface_name` is the interface's description,
 * or its device when it has no assignment. The times are as hostwatch writes
 * them; upstream shows `last_seen` as an ISO date.
 */
export const HostSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      interface_name: text,
      ether_address: text,
      ip_address: text,
      organization_name: z.string().nullish().catch(''),
      first_seen: z.coerce.string().catch(''),
      last_seen: z.coerce.string().catch(''),
    })
  ),
})
export type HostRow = z.infer<typeof HostSearchSchema>['rows'][number]
