import { z } from 'zod'

// Interface groups (GroupController::searchItem): model values as strings,
// `members` the members' descriptions, comma separated. The built-in groups
// (OpenVPN, IPsec, WireGuard: GroupField) are keyed by name, not by a uuid.

const listed = z.string().catch('')

export const GroupSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      ifname: listed,
      members: listed,
      sequence: listed,
      nogroup: listed,
      descr: listed,
    })
  ),
})
export type GroupSearchRow = z.infer<typeof GroupSearchSchema>['rows'][number]
