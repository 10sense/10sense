import { z } from 'zod'

/**
 * `core/defaults/get`. Written from DefaultsController.php: there is no capture
 * of it, so nothing is required. Upstream answers the address of the default
 * LAN, or "192.168.1.1" when it cannot read the defaults file.
 */
export const DefaultsSchema = z.looseObject({ default_ip: z.string().optional() })

/**
 * The answer of `core/defaults/factory_defaults` (also unseen): "ok" once the
 * reset is scheduled, "failed" for anything but a POST. An answer that says neither,
 * and gives no error, does not tell whether the firewall is resetting: it is refused.
 */
export const FactoryDefaultsResultSchema = z
  .looseObject({
    status: z.string().optional(),
    errorMessage: z.string().optional(),
  })
  .refine(
    ({ status, errorMessage }) =>
      status === 'ok' || status === 'failed' || Boolean(errorMessage?.trim())
  )
