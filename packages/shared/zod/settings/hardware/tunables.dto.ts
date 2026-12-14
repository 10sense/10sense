import { z } from 'zod'

// OPNsense\Core\Api\TunablesController

/** The fields of one tunable, the same in a search row and in `get_item`. */
const TunableSchema = z.looseObject({
  tunable: z.string(),
  value: z.string(),
  descr: z.string(),
  default_value: z.string(),
  /** "w" runtime, "t" boot-time, "r" read-only; "" when the running system does not know it. */
  type: z.string(),
})

export const TunableSearchSchema = z.object({
  rows: z.array(TunableSchema.extend({ uuid: z.string() })),
})

export const TunableItemSchema = z.object({ sysctl: TunableSchema })
