import { z } from 'zod'

// The jobs of the Diagnostics controllers that run in the background on the
// firewall (ping, packet capture): start, stop and remove all answer so.

export const JobActionSchema = z.looseObject({
  status: z.string(),
  status_msg: z.string().optional(),
})
