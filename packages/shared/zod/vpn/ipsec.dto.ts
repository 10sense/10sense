import { z } from 'zod'

// IPsec's searchBase rows (ConnectionsController::search*, PoolsController,
// VtiController, PreSharedKeysController and KeyPairsController::searchItem):
// model values as strings, `%field` the display text of an option. Pre-shared
// key and key pair rows also carry the keys; the stores drop them.

const listed = z.string().catch('')

export const ConnectionSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      description: listed,
      local_addrs: listed,
      remote_addrs: listed,
      version: listed,
      '%version': listed.optional(),
    })
  ),
})
export type ConnectionSearchRow = z.infer<typeof ConnectionSearchSchema>['rows'][number]

/** Local and remote authentication rounds. */
export const AuthSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      description: listed,
      round: listed,
      auth: listed,
      '%auth': listed.optional(),
    })
  ),
})
export type AuthSearchRow = z.infer<typeof AuthSearchSchema>['rows'][number]

export const ChildSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      description: listed,
      local_ts: listed,
      remote_ts: listed,
    })
  ),
})
export type ChildSearchRow = z.infer<typeof ChildSearchSchema>['rows'][number]

export const PoolSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      name: listed,
      addrs: listed,
      dns: listed,
    })
  ),
})
export type PoolSearchRow = z.infer<typeof PoolSearchSchema>['rows'][number]

export const PreSharedKeySearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      ident: listed,
      remote_ident: listed,
      keyType: listed,
      '%keyType': listed.optional(),
      description: listed,
    })
  ),
})
export type PreSharedKeySearchRow = z.infer<typeof PreSharedKeySearchSchema>['rows'][number]

export const KeyPairSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: listed,
      keyType: listed,
      '%keyType': listed.optional(),
      keySize: listed,
      keyFingerprint: listed,
    })
  ),
})
export type KeyPairSearchRow = z.infer<typeof KeyPairSearchSchema>['rows'][number]

export const VtiSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      reqid: listed,
      local: listed,
      remote: listed,
      description: listed,
    })
  ),
})
export type VtiSearchRow = z.infer<typeof VtiSearchSchema>['rows'][number]
