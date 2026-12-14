import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

// OPNsense\Auth\Api\GroupController.

export const GroupSearchSchema = z.object({
  rows: z.array(
    z.object({
      uuid: z.string(),
      name: z.string(),
      description: z.string(),
      /** User ids, comma-separated. */
      member: z.string(),
    })
  ),
})

export const GroupItemSchema = z.object({
  group: z.object({
    gid: z.string(),
    name: z.string(),
    scope: z.string(),
    description: z.string(),
    priv: OptionListSchema,
    member: OptionListSchema,
    source_networks: OptionListSchema,
  }),
})
