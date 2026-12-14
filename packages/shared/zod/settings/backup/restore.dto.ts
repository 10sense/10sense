import { z } from 'zod'
import { OptionListSchema, SaveResultSchema } from '../../common.dto'

// /tensense/backup of the os-10sense plugin, which is not in the spec.

/** The parts of a configuration that can be restored on their own. */
export const RestoreAreasSchema = z.object({ areas: OptionListSchema })

export const RestoreResultSchema = SaveResultSchema.extend({
  /** "0": saved, but the steps after it failed. */
  finished: z.string().optional(),
  /** "1": the file names interfaces that the firewall does not have. */
  interface_mismatch: z.string().optional(),
  rebooting: z.string().optional(),
})
