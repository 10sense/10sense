import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

// OPNsense\Cron\Api\SettingsController.

export const JobSearchSchema = z.object({
  rows: z.array(
    z.object({
      uuid: z.string(),
      /** The configd action, e.g. "firmware auto-update". */
      command: z.string(),
      /** Its description; missing when the firewall has no such action (any more). */
      '%command': z.string().optional(),
      minutes: z.string(),
      hours: z.string(),
      description: z.string(),
    })
  ),
})

export const JobItemSchema = z.object({
  job: z.object({
    /** "cron", or the module that created the job. */
    origin: z.string(),
    enabled: z.string(),
    minutes: z.string(),
    hours: z.string(),
    days: z.string(),
    months: z.string(),
    weekdays: z.string(),
    /** Without a selected option when the firewall no longer has the job's command. */
    command: OptionListSchema,
    parameters: z.string(),
    description: z.string(),
  }),
})
