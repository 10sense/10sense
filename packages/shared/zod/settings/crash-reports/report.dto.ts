import { z } from 'zod'
import { SaveResultSchema } from '../../common.dto'

// /tensense/crash_reporter of the os-10sense plugin, which is not in the spec.

export const CrashReportSchema = z.object({
  detected: z.string(),
  /** "0" on a development deployment. */
  can_submit: z.string(),
  email: z.string(),
  /** What a submission contains: system information, logs and dumps. */
  report: z.array(z.object({ title: z.string(), content: z.string() })),
})
export type CrashReport = z.infer<typeof CrashReportSchema>

export const CrashSubmitResultSchema = SaveResultSchema.extend({
  /** Why it was not sent, when no field is at fault. */
  message: z.string().optional(),
})
