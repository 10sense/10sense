import { z } from 'zod'

const text = z.string().catch('')

/**
 * vip_settings/search_item: `address` is the subnet with its bits, `vhid_txt`
 * the VHID (with its advertisement frequency for CARP), `%field` the display
 * name of an option field.
 */
export const VipSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      address: text,
      mode: text,
      '%mode': text.optional(),
      interface: text,
      '%interface': text.optional(),
      descr: text,
    })
  ),
})

/** vip_settings/get_unused_vhid: the first VHID no address uses, if one is left. */
export const UnusedVhidSchema = z.looseObject({
  vhid: z.union([z.number(), z.string()]).optional(),
  status: text,
})

/**
 * diagnostics/interface/get_vip_status: the CARP and IP alias addresses with a
 * VHID, from ifconfig and, for those not configured yet, the model. `status`
 * is MASTER, BACKUP, INIT or DISABLED; `interface` is null for a device
 * without an assignment.
 */
export const VipStatusSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      interface: z.string().nullish().catch(null),
      vhid: z.union([z.string(), z.number()]).transform(String).catch(''),
      vhid_txt: z.union([z.string(), z.number()]).transform(String).catch(''),
      subnet: text,
      status: text,
      status_txt: text,
      /** carp, or ipalias for an alias on a CARP VHID. */
      mode: text,
    })
  ),
  /** `interface show carp`: the sysctls and maintenance mode. */
  carp: z
    .looseObject({
      demotion: z.union([z.string(), z.number()]).transform(String).catch(''),
      allow: z.union([z.string(), z.number()]).transform(String).catch(''),
      maintenancemode: z.union([z.boolean(), z.string(), z.number()]).catch(false),
      status_msg: text.optional(),
    })
    .optional()
    .catch(undefined),
})

/** diagnostics/interface/carp_status/{status}: `{status: 'ok', action}`, else a failure. */
export const CarpStatusResultSchema = z.looseObject({ status: text })

/** diagnostics/interface/get_pfsync_nodes: the hosts pfsync knows by creator id. */
export const PfsyncNodesSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      creatorid: text,
      this: z.union([z.boolean(), z.number(), z.string()]).catch(0),
    })
  ),
})
