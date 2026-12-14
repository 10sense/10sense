import { z } from 'zod'

// OPNsense\Diagnostics\Api\SystemController::memoryAction answers what
// `vmstat -m -z --libxo json` prints: the malloc types (-m) and the UMA zones
// (-z). Checked against the capture of the lab firewall:
// - The lists sit under `vmstat` there, beside `__version`. Upstream's PHP reads
//   them at the top and renames `type` to `name` and adds `totals`; the lab
//   answers none of that. Both places are read, and `type` or `name`.
// - Every number is a JSON number. A type's `memory-use` is in BYTES (an
//   `acpitask` with one item holds 229376; `vmstat` would print kilobytes).
//   Upstream sums it and calls the total "k", which is wrong, as is the zone
//   total, which adds up item counts.
// - A type's `size` lists the allocation sizes in bytes, empty for the large
//   ones. A zone's `limit` is 0 when it has none.
// - Names are not unique: the zone "vm pgcache" appears twice.
//
// A number that is not one (a string with a suffix, a missing key) becomes
// `undefined` and is shown as missing, never as 0 or NaN. Only the name is
// needed to tell a row from nothing; the others come from the capture only.

/** A finite number; a string holding just a number is accepted, anything else is unknown. */
const amount = z
  .unknown()
  .transform((value): number | undefined => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : undefined
    }
    return undefined
  })
  // A missing key is unknown too.
  .optional()

const name = z.string().default('')

export const MallocTypeSchema = z.looseObject({
  /** The lab's key. */
  type: name,
  /** Upstream's key, after its rename. */
  name: name,
  'in-use': amount,
  /** Bytes. */
  'memory-use': amount,
  requests: amount,
  /** Bytes, in the order of `vmstat`. */
  size: z.array(amount).catch([]),
})

export const MemoryZoneSchema = z.looseObject({
  name: name,
  /** Bytes per item. */
  size: amount,
  /** 0: no limit. */
  limit: amount,
  used: amount,
  free: amount,
  requests: amount,
  fail: amount,
})

const Lists = z.looseObject({
  'malloc-statistics': z.looseObject({ memory: z.array(MallocTypeSchema).optional() }).optional(),
  'memory-zone-statistics': z
    .looseObject({ zone: z.array(MemoryZoneSchema).optional() })
    .optional(),
})

export const MemorySchema = Lists.extend({ vmstat: Lists.optional() })
export type MallocType = z.infer<typeof MallocTypeSchema>
export type MemoryZone = z.infer<typeof MemoryZoneSchema>
