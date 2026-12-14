import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

// OPNsense\Auth\Api\PrivController

/** Names, not ids, of the users and groups. */
export const PrivilegeSearchSchema = z.object({
  rows: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      /** One URL pattern per line. */
      match: z.string(),
      users: z.array(z.string()),
      groups: z.array(z.string()),
      /** `[]` when the privilege has none; 26.1 does not send it. */
      authority: z
        .union([z.string(), z.array(z.string())])
        .optional()
        .transform((value) => (Array.isArray(value) ? value.join(', ') : (value ?? ''))),
    })
  ),
})

/** Answers the same for an id that does not exist, with nothing selected. */
export const PrivilegeItemSchema = z.object({
  priv: z.object({ users: OptionListSchema, groups: OptionListSchema }),
})
