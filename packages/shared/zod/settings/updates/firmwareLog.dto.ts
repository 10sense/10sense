import { z } from 'zod'

/**
 * `log/{clear}` (POST): `{ status: 'ok', log }` with the upgrade log, without
 * `log` when it is empty; `log/1` clears it first. `{ status: 'failure' }` for
 * a GET. The text is the firewall's, shown verbatim. Empty when there is none.
 */
export const FirmwareLogSchema = z
  .looseObject({ status: z.string().optional(), log: z.string().optional() })
  .transform((value) => value.log ?? '')
