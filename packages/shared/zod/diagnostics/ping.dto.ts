import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// OPNsense\Diagnostics\Api\PingController

/** `set` creates a job (without starting it) and returns its id. */
export const PingCreateSchema = SaveResultSchema.extend({ uuid: z.string().optional() })

/** start, stop and remove. */
export const PingActionSchema = z.looseObject({
  status: z.string(),
  status_msg: z.string().optional(),
})

// Statistics are null until ping has reported them.
const stat = z.union([z.string(), z.number()]).nullish()

export const PingJobsSchema = z.object({
  rows: z.array(
    z.looseObject({
      id: z.string(),
      status: z.string(),
      hostname: z.string(),
      source_address: z.string().optional(),
      description: z.string().optional(),
      send: stat,
      received: stat,
      loss: stat,
      min: stat,
      avg: stat,
      max: stat,
      'std-dev': stat,
      last_error: z.string().nullish(),
    })
  ),
})
export type PingJobWire = z.infer<typeof PingJobsSchema>['rows'][number]
