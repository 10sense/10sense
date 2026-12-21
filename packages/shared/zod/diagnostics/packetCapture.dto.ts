import { z } from 'zod'
import { phpRecord, SaveResultSchema } from '../common.dto'

// OPNsense\Diagnostics\Api\PacketCaptureController (scripts/interfaces/capture.py)

/** `set` stores a job (without starting it) and returns its id. */
export const CaptureCreateSchema = SaveResultSchema.extend({ uuid: z.string().optional() })

// A job is the form as `set` stored it: flat strings, interfaces joined by commas.
const value = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined ? '' : String(v)))

export const CaptureJobsSchema = z.object({
  rows: z.array(
    z.looseObject({
      id: z.string(),
      status: z.string(),
      interface: value,
      description: value,
      promiscuous: value,
      fam: value,
      protocol_not: value,
      protocol: value,
      host: value,
      port_not: value,
      port: value,
      snaplen: value,
      count: value,
    })
  ),
})
export type CaptureJobWire = z.infer<typeof CaptureJobsSchema>['rows'][number]

/** A packet as tcpdump printed it; the MAC addresses when it showed them. */
const PacketSchema = z.looseObject({
  timestamp: z.string(),
  esrc: z.string().nullish(),
  edst: z.string().nullish(),
  raw: z.string(),
})

/** The packets of each interface (device) of the job, at most about 500 each. */
export const CaptureViewSchema = z.looseObject({
  status: z.string(),
  // A job without files yet has none: PHP sends `[]`.
  interfaces: phpRecord(
    z.looseObject({ name: z.string().optional(), rows: z.array(PacketSchema) })
  ).optional(),
})
export type CaptureViewWire = z.infer<typeof CaptureViewSchema>
