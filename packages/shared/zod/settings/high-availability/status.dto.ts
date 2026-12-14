import { z } from 'zod'

// OPNsense\Core\Api\HasyncStatusController. It forwards what the backup
// firewall answers to an XML-RPC call, so every answer depends on the peer.

const VersionSchema = z.looseObject({ version: z.string() })

/** The peer's versions. `_my_version` is this firewall's, which upstream adds to the firmware. */
const PeerVersionsSchema = z.object({
  firmware: z.looseObject({ version: z.string(), _my_version: z.string().optional() }),
  base: VersionSchema,
  kernel: VersionSchema,
})
export type PeerVersions = z.infer<typeof PeerVersionsSchema>

/**
 * `version`. `response` is `false` when the backup firewall did not answer (the
 * captured answer of a firewall without a peer). When the script throws,
 * upstream answers `{ status: "error", message }` instead, which has no `response`.
 */
export const VersionAnswerSchema = z.object({
  response: z.union([PeerVersionsSchema, z.literal(false), z.null()]).optional(),
})

/** A service id is a string, or a number for services that count (an OpenVPN instance). */
const ServiceIdSchema = z.union([z.string(), z.number()]).transform(String)

/** One service of the peer (`opnsense.list_services`, plus upstream's `uid`). */
export const ServiceRowSchema = z.looseObject({
  name: z.string(),
  description: z.string().optional(),
  id: ServiceIdSchema.optional(),
  /** Running. Only a plain boolean is expected; a number is read as one. */
  status: z.union([z.boolean(), z.number()]),
  /** Services that cannot be stopped, as the firewall cannot tell whether they run. */
  nocheck: z.union([z.boolean(), z.number()]).optional(),
  /** The web GUI, configd and the gateway watcher: stopping one takes the peer's management away. */
  locked: z.union([z.boolean(), z.number()]).optional(),
})
export type ServiceRow = z.infer<typeof ServiceRowSchema>

export const ServicesAnswerSchema = z.object({ rows: z.array(ServiceRowSchema) })

/**
 * The answer of start, stop, restart and restart_all. Anything but `status:
 * "ok"` is a refusal, `message` being the exception's text; `fetch error` and
 * `parse error` come from the XML-RPC client (its 60 s timeout among them) and
 * say nothing about whether the peer did the work. A single service's
 * `response` is the peer's sentence, HTML-escaped, and `false` when there was
 * no peer to ask. Under `status: "ok"` it can also say "Could not find
 * unknown service". `restart_all` sends `count`, the services it read: it
 * ignores the result of every restart.
 */
export const ActionAnswerSchema = z.object({
  status: z.string(),
  message: z.string().optional(),
  response: z.union([z.string(), z.boolean(), z.null()]).optional(),
})
