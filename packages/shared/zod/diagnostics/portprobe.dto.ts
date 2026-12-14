import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// OPNsense\Diagnostics\Api\PortprobeController

// `set` runs `nc`: `message` is what it wrote to stderr (the connection
// outcome), `payload` the text the server sent (only with `showtext`).
export const PortprobeResultSchema = SaveResultSchema.extend({
  response: z
    .looseObject({ message: z.string().optional(), payload: z.string().optional() })
    .nullish(),
})
