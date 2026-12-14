import { z } from 'zod'
import { phpRecord } from '../common.dto'

// GET core/system/status (OPNsense\Core\Api\SystemController::statusAction).

export const StatusLevelSchema = z.enum(['ERROR', 'WARNING', 'NOTICE', 'OK'])
export type StatusLevel = z.infer<typeof StatusLevelSchema>

const SubsystemSchema = z.looseObject({
  title: z.string(),
  message: z.string(),
  status: StatusLevelSchema,
  /** An upstream page about the problem. */
  location: z.string().nullish(),
  /** Unix time in seconds. */
  timestamp: z.number().nullish(),
  persistent: z.boolean(),
  isBanner: z.boolean(),
})

export const SystemStatusSchema = z.looseObject({
  metadata: z.looseObject({
    system: z.looseObject({
      // Upstream bug: with nothing to report it is the number of OK, not its name.
      status: z.union([StatusLevelSchema, z.literal(2).transform(() => 'OK' as const)]),
      message: z.string(),
      title: z.string(),
    }),
  }),
  // Absent when there is nothing to report.
  subsystems: phpRecord(SubsystemSchema).optional(),
})
