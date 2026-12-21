import { z } from 'zod'

// These actions are untyped in the OpenAPI spec; the shapes come from
// OPNsense\Diagnostics\Api\SystemController.

export const SystemInformationSchema = z.object({
  name: z.string(),
  versions: z.array(z.string()),
  /** A sentence: updates are pending, or a check is due. */
  updates: z.string().optional(),
})

export const SystemTimeSchema = z.object({
  uptime: z.string(),
  loadavg: z.string(),
  datetime: z.string(),
  config: z.string(),
})

export type SystemInformation = z.infer<typeof SystemInformationSchema>
export type SystemTime = z.infer<typeof SystemTimeSchema>
