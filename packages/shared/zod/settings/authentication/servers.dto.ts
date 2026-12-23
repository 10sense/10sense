import { z } from 'zod'
import { SaveResultSchema, phpRecord } from '../../common.dto'

// /tensense/auth_servers and /tensense/auth_tester of the os-10sense plugin,
// which are not in the spec: the legacy system_authservers.php and
// diag_authentication.php have no API.

export const AuthServerRowsSchema = z.object({
  rows: z.array(
    z.object({
      /** The refid; `local` for the local database (empty in an older plugin). */
      id: z.string(),
      name: z.string(),
      type: z.string(),
      description: z.string(),
      host: z.string(),
      /** False for the local database in an older plugin only. */
      editable: z.boolean(),
    })
  ),
})

/** A field that the connector of a type asks for, on top of the common ones. */
export const AuthServerFieldSchema = z.object({
  name: z.string(),
  label: z.string(),
  help: z.string(),
  kind: z.enum(['text', 'select', 'checkbox']),
  default: z.string(),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
})
export type AuthServerField = z.infer<typeof AuthServerFieldSchema>

export const AuthServerOptionsSchema = z.object({
  types: z.array(
    z.object({
      type: z.string(),
      description: z.string(),
      fields: z.array(AuthServerFieldSchema),
    })
  ),
  /** The local groups that the synchronisation can choose. */
  groups: z.array(z.string()),
})
export type AuthServerOptions = z.infer<typeof AuthServerOptionsSchema>

/**
 * A server's form. A check box is "0"/"1" and the groups are lists. A secret is
 * never read: `<name>_set` says whether there is one. That of the local database is
 * the password policy of the local accounts.
 */
export const AuthServerSchema = z.object({
  server: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
})

/** An answer of add, set and del: `failed` without `validations` is a server that does not exist. */
export const AuthServerSaveSchema = SaveResultSchema

export const AuthTesterServersSchema = z.object({ servers: z.array(z.string()) })

export const AuthTesterResultSchema = SaveResultSchema.extend({
  /** Absent when the request was refused (`validations`). */
  authenticated: z.boolean().optional(),
  groups: z.array(z.string()).default([]),
  /** What the user may open, and from which networks (none: from anywhere). */
  locations: z.array(z.object({ uri: z.string(), networks: z.array(z.string()) })).default([]),
  /** What the server told about the user. */
  attributes: phpRecord(z.string()).default({}),
  /** Why it failed, from the server. */
  errors: z.array(z.string()).default([]),
})
export type AuthTesterResult = z.infer<typeof AuthTesterResultSchema>
