import { z } from 'zod'

// The firewall's services (OPNsense\Core\Api\ServiceController).

const flag = z
  .union([z.number(), z.string(), z.boolean()])
  .transform((v) => v === 1 || v === '1' || v === true)

/**
 * search: `id` is the service's name, with `/<instance>` for one of several
 * (e.g. `kea-dhcp/v4`); a `locked` service can be restarted, not stopped.
 */
export const ServiceSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      id: z.string(),
      name: z.string().catch(''),
      description: z.string().catch(''),
      running: flag.catch(false),
      locked: flag.catch(false),
    })
  ),
})
