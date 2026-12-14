import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

// OPNsense\Syslog\Api\SettingsController::searchDestinationsAction
export const DestinationSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      description: z.string(),
      transport: z.string(),
      /** Display text, e.g. "UDP(4)". Absent when it equals `transport`. */
      '%transport': z.string().optional(),
      hostname: z.string(),
      port: z.string(),
    })
  ),
})
export type DestinationSearchRow = z.infer<typeof DestinationSearchSchema>['rows'][number]

// SettingsController::getDestinationAction: model values, options as OptionLists.
export const DestinationItemSchema = z.object({
  destination: z.looseObject({
    enabled: z.string(),
    transport: OptionListSchema,
    hostname: z.string(),
    port: z.string(),
    certificate: OptionListSchema,
    rfc5424: z.string(),
    /** Absent in older releases, such as 26.7.7. */
    suppress: z.string().optional(),
    description: z.string(),
    program: OptionListSchema,
    level: OptionListSchema,
    facility: OptionListSchema,
  }),
})
