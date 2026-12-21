import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// /tensense/ppps of the os-10sense plugin, which is not in the spec: the legacy
// interfaces_ppps.php and interfaces_ppps_edit.php have no API (see Ppps.php).

/** The link types, as the legacy form offers them: a modem (PPP), PPPoE, PPTP and L2TP. */
export const PPP_TYPES = ['ppp', 'pppoe', 'pptp', 'l2tp'] as const
export type PppType = (typeof PPP_TYPES)[number]

export const PppRowsSchema = z.object({
  rows: z.array(
    z.object({
      /** The device, e.g. pppoe0: its type and its number. */
      id: z.string(),
      type: z.string(),
      /** The ports, an assigned interface by its description, as the legacy list shows them. */
      links: z.string(),
      description: z.string(),
      /** The interface on the link, e.g. wan; null when none is. */
      assigned: z.string().nullable(),
    })
  ),
})

const PortOptionsSchema = z.array(z.object({ value: z.string(), label: z.string() }))

/** What a link can be on: the serial devices for a modem, the network devices for the others. */
export const PppPortsSchema = z.object({
  serial: PortOptionsSchema,
  interface: PortOptionsSchema,
})
export type PppPorts = z.infer<typeof PppPortsSchema>

/**
 * A link's form. A check box is "0"/"1". `ports` and the values of each link
 * (`localip` … `mrru`) are lists in the order of `ports`. The password is never
 * read: `password_set` says whether there is one.
 */
export const PppSchema = z.object({
  ppp: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
})

/** An answer of add, set and del: `id` is the device as saved (a new type renames it). */
export const PppSaveSchema = SaveResultSchema.extend({
  id: z.string().optional(),
  /** Why a delete was refused: the link is in use. */
  messages: z.array(z.string()).optional(),
})
