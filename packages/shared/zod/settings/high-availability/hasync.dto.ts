import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

/**
 * `core/hasync/get` (OPNsense\Core\Api\HasyncController), without
 * `pfsyncversion`, which the page leaves out, and `password`. The firewall sends
 * that password in clear; parsing drops it, and the page only ever writes it.
 */
export const HasyncSchema = z.object({
  hasync: z.object({
    /** The key `""` ("Disabled") is always there. */
    pfsyncinterface: OptionListSchema,
    pfsyncpeerip: z.string(),
    disablepreempt: z.string(),
    disconnectppps: z.string(),
    pfsyncdefer: z.string(),
    synchronizetoip: z.string(),
    username: z.string(),
    verifypeer: z.string(),
    /**
     * Upstream asks configd for this list, and sends an empty one when that
     * fails. Saving would then clear the services the firewall has selected.
     */
    syncitems: OptionListSchema.refine((list) => Object.keys(list).length > 0),
  }),
})
export type Hasync = z.infer<typeof HasyncSchema>['hasync']
