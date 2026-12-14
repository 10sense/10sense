import { z } from 'zod'

// WireGuard's searchBase rows (ServerController::searchServer,
// ClientController::searchClient): model values as strings, `%field` the
// display text of a relation. Rows also carry private keys; the stores keep
// only whether one is stored.

const listed = z.string().catch('')

export const InstanceSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      name: z.string(),
      /** The device, e.g. `wg0`. */
      interface: listed,
      pubkey: listed,
      port: listed,
      mtu: listed,
      dns: listed,
      tunneladdress: listed,
    })
  ),
})
export type InstanceSearchRow = z.infer<typeof InstanceSearchSchema>['rows'][number]

export const PeerSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      name: z.string(),
      pubkey: listed,
      privkey: listed,
      tunneladdress: listed,
      serveraddress: listed,
      serverport: listed,
      keepalive: listed,
      /** The instances' uuids, and (`%servers`) their names. */
      servers: listed,
      '%servers': listed.optional(),
    })
  ),
})
export type PeerSearchRow = z.infer<typeof PeerSearchSchema>['rows'][number]
