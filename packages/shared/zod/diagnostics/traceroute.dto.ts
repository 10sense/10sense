import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// OPNsense\Diagnostics\Api\TracerouteController

const TraceHopSchema = z.looseObject({
  ttl: z.string(),
  AS: z.string(),
  host: z.string(),
  address: z.string(),
  probes: z.string(),
})
export type TraceHopWire = z.infer<typeof TraceHopSchema>

// `set` runs the trace. `response` is the script's output, or null when the
// script printed nothing usable.
export const TraceResultSchema = SaveResultSchema.extend({
  response: z
    .looseObject({
      rows: z.array(TraceHopSchema),
      notice: z.string().optional(),
      error: z.string().optional(),
    })
    .nullish(),
})
