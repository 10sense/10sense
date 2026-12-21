import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// /tensense/ppps of the os-10sense plugin, which is not in the spec: the legacy
// interfaces_ppps.php and interfaces_ppps_edit.php have no API (see Ppps.php).

/**
 * The types of a link (`PppLink.php`): PPPoE, PPTP and L2TP. A modem, type
 * `ppp`, has its own form (`PppModem.php`).
 */
export const LINK_TYPES = ['pppoe', 'pptp', 'l2tp'] as const
export type LinkType = (typeof LINK_TYPES)[number]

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

/** What a link can be on: the network devices of a link, the serial devices of a modem. */
const PortsSchema = z.array(z.object({ value: z.string(), label: z.string() }))

/**
 * A link's form, and what it can be on; no form for a new one. A check box is
 * "0"/"1". `ports` and the values of each port (`localip` … `mrru`) are lists
 * in the order of `ports`. The password is never read: `password_set` says
 * whether there is one.
 */
export const PppLinkSchema = z.object({
  ppp: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
  ports: PortsSchema,
})

/** A modem's form, all of it text: its one `port`, and that port's parameters. */
export const PppModemSchema = z.object({
  modem: z.record(z.string(), z.string()).optional(),
  ports: PortsSchema,
})

/** A way to connect that a provider offers: a GSM access point, or its CDMA network (no `apn`). */
const ServicePlanSchema = z.object({
  name: z.string(),
  apn: z.string(),
  username: z.string(),
  password: z.string(),
  cdma: z.boolean(),
})

/**
 * The plans of core's database of mobile broadband providers, which a modem's
 * form fills in from (PppModem::serviceProviders). A country is its ISO 3166
 * code, in capitals.
 */
export const ServiceProvidersSchema = z.object({
  countries: z.array(
    z.object({
      code: z.string(),
      providers: z.array(z.object({ name: z.string(), plans: z.array(ServicePlanSchema) })),
    })
  ),
})
export type ServiceCountry = z.infer<typeof ServiceProvidersSchema>['countries'][number]
export type ServicePlan = z.infer<typeof ServicePlanSchema>

/** An answer of add, set and del: `id` is the device as saved (a new type renames it). */
export const PppSaveSchema = SaveResultSchema.extend({
  id: z.string().optional(),
  /** Why a delete was refused: the link is in use. */
  messages: z.array(z.string()).optional(),
})
