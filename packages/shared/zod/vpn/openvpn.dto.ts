import { z } from 'zod'

// OpenVPN's searchBase rows (InstancesController::search and
// searchStaticKey, ClientOverwritesController::search): model values as
// strings, `%field` the display text of an option. Static key rows also carry
// the key; the store drops it.

const listed = z.string().catch('')

export const InstanceSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      description: listed,
      role: listed,
      '%role': listed.optional(),
      proto: listed,
      '%proto': listed.optional(),
      port: listed,
      dev_type: listed,
    })
  ),
})
export type InstanceSearchRow = z.infer<typeof InstanceSearchSchema>['rows'][number]

export const OverrideSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      common_name: listed,
      description: listed,
      tunnel_network: listed,
    })
  ),
})
export type OverrideSearchRow = z.infer<typeof OverrideSearchSchema>['rows'][number]

export const StaticKeySearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      description: listed,
      mode: listed,
      '%mode': listed.optional(),
    })
  ),
})
export type StaticKeySearchRow = z.infer<typeof StaticKeySearchSchema>['rows'][number]
