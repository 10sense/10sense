import { z } from 'zod'
import { phpRecord } from '../common.dto'

// OPNsense\Diagnostics\Api\TrafficController.

/** `interface`: the counters of each assigned, enabled interface, by its id ("lan"). */
export const TrafficCountersSchema = z.looseObject({
  interfaces: phpRecord(
    z.looseObject({
      name: z.string(),
      'bytes received': z.coerce.number(),
      'bytes transmitted': z.coerce.number(),
      // Read by the dashboard's interface statistics only.
      'packets received': z.coerce.number().catch(0),
      'packets transmitted': z.coerce.number().catch(0),
      'input errors': z.coerce.number().catch(0),
      'output errors': z.coerce.number().catch(0),
      collisions: z.coerce.number().catch(0),
    })
  ),
  /** On the firewall, in seconds. */
  time: z.number(),
})

const TopHostSchema = z.looseObject({
  address: z.string(),
  /** '' when the address has no name. */
  rname: z.string(),
  rate_bits_in: z.number(),
  rate_bits_out: z.number(),
  cumulative_bytes_in: z.number(),
  cumulative_bytes_out: z.number(),
  /** What the host receives, by peer. There is no such thing for what it sends. */
  details: z.array(
    z.looseObject({
      address: z.string(),
      rate_bits: z.number(),
      cumulative_bytes: z.number(),
    })
  ),
})

/** `top`: the hosts seen in about two seconds, by interface id. */
export const TopHostsSchema = phpRecord(
  z.looseObject({ records: z.array(TopHostSchema), status: z.string() })
)
