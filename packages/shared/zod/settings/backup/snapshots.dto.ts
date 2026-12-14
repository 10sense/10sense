import { z } from 'zod'

// OPNsense\Core\Api\SnapshotsController. Snapshots are ZFS boot environments;
// most of what it returns is the output of `bectl`.

export const SnapshotSupportSchema = z.object({ supported: z.boolean() })

export const SnapshotRowSchema = z.looseObject({
  uuid: z.string(),
  name: z.string(),
  /**
   * `bectl list`: "N" active now, "R" active on reboot, "NR" both, "-" neither.
   * "T" stands for the next reboot only, which the API cannot set.
   */
  active: z.string(),
  mountpoint: z.string(),
  /** With its unit, e.g. "1.27G". */
  size: z.string(),
  /** Seconds since 1970. */
  created: z.number(),
})
export type SnapshotRow = z.infer<typeof SnapshotRowSchema>

export const SnapshotSearchSchema = z.object({ rows: z.array(SnapshotRowSchema) })

/**
 * One snapshot, with the properties of its row. For a new one, and for a uuid
 * that does not exist: a proposed name, and an empty `uuid`. Older releases
 * leave the `note` out of that answer.
 */
export const SnapshotGetSchema = z.looseObject({
  uuid: z.string(),
  name: z.string(),
  note: z.string().default(''),
})

/** The answer of add, set, del and activate: `status`, where others have `result`. */
export const SnapshotResultSchema = z.looseObject({
  /** "ok" or "failed". */
  status: z.string(),
  /** A confirmation, or what `bectl` said when it failed. */
  result: z.string().optional(),
  /** Rejected by the controller, before it ran `bectl`. */
  validations: z.record(z.string(), z.string()).optional(),
})
