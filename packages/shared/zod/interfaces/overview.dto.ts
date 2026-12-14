import { z } from 'zod'

// OPNsense\Interfaces\Api\OverviewController::interfacesInfoAction. Rows carry the
// whole interface config, secrets included; zod drops everything not listed here.
// An unassigned device has an empty identifier and none of the assigned fields.

const text = z.string().nullish().catch(undefined)

export const InterfacesInfoSchema = z.object({
  rows: z.array(
    z.object({
      device: z.string(),
      identifier: z.string(),
      description: z.string(),
      enabled: z.boolean().nullish(),
      /** "up", "down", or what ifconfig says instead, e.g. "no carrier". */
      status: z.string().optional(),
      media: z.string().optional(),
      cell_mode: z.string().optional(),
      /** The primary address of the family, with its prefix length; empty without one. */
      addr4: text,
      addr6: text,
      // Absent on unassigned devices.
      config: z.object({ virtual: z.string().optional() }).optional(),
    })
  ),
})
export type InterfacesInfoRow = z.infer<typeof InterfacesInfoSchema>['rows'][number]
