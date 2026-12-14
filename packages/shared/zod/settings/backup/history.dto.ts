import { z } from 'zod'

// OPNsense\Core\Api\BackupController: the configuration backups of the firewall
// itself (`/conf/backup`). The host in every path is `this`.

export const BackupRowSchema = z.looseObject({
  /** The file name, e.g. "config-1796862816.2065.xml". */
  id: z.string(),
  /** Seconds since 1970, with a fraction; a string. */
  time: z.coerce.number().finite(),
  /** What changed, as upstream words it ("... made changes"); may be empty. */
  description: z.string(),
  /** Who changed it, often with the address: "root@10.0.0.2". */
  username: z.string(),
  /** Bytes. */
  filesize: z.number(),
})
export type BackupRow = z.infer<typeof BackupRowSchema>

/** Newest first. */
export const BackupListSchema = z.object({ items: z.array(BackupRowSchema) })

/**
 * Lines of `diff -u`. Upstream escapes each with `htmlspecialchars`, also for an
 * API key. An unknown backup gives no lines, as does no difference.
 */
export const BackupDiffSchema = z.object({ items: z.array(z.string()) })

/**
 * The answer of `revert_backup` and `delete_backup`: "reverted" or "deleted",
 * "not_found", or "failed" (not a POST).
 */
export const BackupResultSchema = z.looseObject({ status: z.string() })
