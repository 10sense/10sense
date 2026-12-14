import { z } from 'zod'
import { phpRecord } from '../common.dto'

// OPNsense\Diagnostics\Api\NetworkinsightController, and reverse lookup of
// OPNsense\Diagnostics\Api\DnsController.

/** `get_interfaces`: device ("vtnet0") to name. */
export const InsightInterfacesSchema = phpRecord(z.string())

export const InsightMetadataSchema = z.looseObject({
  aggregators: phpRecord(z.looseObject({ resolutions: z.array(z.number()) })),
})

/** `timeserie` of FlowInterfaceTotals by "if,direction". */
export const InsightSeriesSchema = z.array(
  z.looseObject({
    /** "vtnet0,in" */
    key: z.string(),
    /** Absent when the device is no longer assigned. */
    interface: z.string().optional(),
    direction: z.string(),
    values: z.array(z.tuple([z.number(), z.number()])),
  })
)

/** A field is '' in the record that sums up what is beyond the maximum number of records. */
const field = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => String(value ?? ''))

/** `top`: which fields there are depends on what it groups by. */
export const InsightTopSchema = phpRecord(
  z.looseObject({
    total: z.number(),
    last_seen: z.union([z.string(), z.number()]).nullish(),
    /** The service's name or port, with its protocol. */
    label: z.string().optional(),
    direction: field,
    dst_port: field,
    service_port: field,
    protocol: field,
    src_addr: field,
    dst_addr: field,
    if: field,
  })
).transform((records) => Object.values(records))
export type InsightTopRecord = z.infer<typeof InsightTopSchema>[number]

/** Address to its name, or to itself when it has none. */
export const ReverseLookupSchema = phpRecord(z.union([z.string(), z.literal(false)])).nullable()
