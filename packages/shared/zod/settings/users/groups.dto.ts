import { z } from 'zod'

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
