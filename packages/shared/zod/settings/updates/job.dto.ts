import { z } from 'zod'

// OPNsense\Core\Api\FirmwareController: the job that runs, and its log.

/**
 * `upgradestatus`. The status is read off the log alone: `done` and `reboot`
 * when it holds that marker, `error` when it is empty, else `running`. So
 * `error` does not mean that a job failed, and `running` does not mean that
 * one runs.
 */
export const FirmwareJobStatusSchema = z.object({ status: z.string(), log: z.string() })
export type FirmwareJobStatus = z.infer<typeof FirmwareJobStatusSchema>

/**
 * `running`: whether a job holds the lock. The status is empty when configd
 * does not answer (it restarts during updates); that fails to parse.
 */
export const FirmwareRunningSchema = z.object({ status: z.enum(['busy', 'ready']) })
