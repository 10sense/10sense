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

// Manual SPD entries (ManualSpdController::search). Rows the firewall makes
// itself have a name instead of a uuid.
export const ManualSpdSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: z.string(),
      reqid: listed,
      connection_child: listed,
      '%connection_child': listed,
      source: listed,
      destination: listed,
      description: listed,
      origin: listed,
    })
  ),
})
export type ManualSpdSearchRow = z.infer<typeof ManualSpdSearchSchema>['rows'][number]

// The kernel's databases (SadController and SpdController::search): what
// setkey reports, so any field may be missing or null. Numbers come as numbers;
// the stores read every value as text.
const kernel = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => (value === null || value === undefined ? '' : String(value)))
  .catch('')

/** The phase 1/2 a kernel entry belongs to, by its reqid; null when none. */
const tunnel = {
  reqid: kernel,
  ikeid: kernel,
  phase1desc: kernel,
  phase2desc: kernel,
}

export const SadSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      id: z.string(),
      src: kernel,
      dst: kernel,
      satype: kernel,
      spi: kernel,
      mode: kernel,
      state: kernel,
      replay: kernel,
      alg_enc: kernel,
      alg_auth: kernel,
      addtime_created: kernel,
      usetime_last: kernel,
      bytes_current: kernel,
      ...tunnel,
    })
  ),
})
export type SadSearchRow = z.infer<typeof SadSearchSchema>['rows'][number]

export const SpdSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      id: z.string(),
      dir: kernel,
      src: kernel,
      src_port: kernel,
      dst: kernel,
      dst_port: kernel,
      upperspec: kernel,
      type: kernel,
      proto: kernel,
      mode: kernel,
      level: kernel,
      /** The tunnel's endpoints, outer source and destination. */
      'src-dst': z.array(z.string()).nullish().catch(null),
      ...tunnel,
    })
  ),
})
export type SpdSearchRow = z.infer<typeof SpdSearchSchema>['rows'][number]

/** The answer of `sad/delete` and `spd/delete`: `ok`, else `failed`. */
export const KernelDeleteSchema = z.looseObject({
  result: z.string(),
  /** `found` when the id matched an entry; `not_found` drops nothing, yet `result` is still `ok`. */
  status: z.string().optional(),
})

/** The generated swanctl.conf (ConnectionsController::swanctl). */
export const SwanctlFileSchema = z.looseObject({
  status: z.string(),
  content: z.string().optional(),
  message: z.string().optional(),
})
