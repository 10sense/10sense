import { z } from 'zod'

/**
 * The answer of `core/system/halt` and `core/system/reboot`. Written from
 * SystemController.php: "ok" once the command is handed to configd, "failed"
 * for anything but a POST.
 */
export const SystemPowerResultSchema = z.looseObject({ status: z.enum(['ok', 'failed']) })
