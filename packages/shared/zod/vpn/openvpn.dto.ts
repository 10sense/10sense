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

// Client export (ExportController): custom actions, keyed objects of PHP
// arrays. PHP sends an empty array as `[]`, so an empty list parses to `{}`.

/** A keyed object, or `[]` when PHP had nothing to key. */
const keyed = <T extends z.ZodType>(value: T) =>
  z.union([
    z.record(z.string(), value),
    z.tuple([]).transform((): Record<string, z.output<T>> => ({})),
  ])

/** A preset as `providers` sends it: null where neither preset nor server has one. */
const preset = z
  .string()
  .nullish()
  .transform((value) => value ?? '')

/**
 * `export/providers`: the enabled servers, by id (an instance's uuid, a legacy
 * server's vpnid), each with its saved export presets, or the server's own
 * values where none are saved.
 */
export const ExportProvidersSchema = keyed(
  z.looseObject({
    name: z.string(),
    vpnid: z.string(),
    hostname: preset,
    template: preset,
    local_port: preset,
    random_local_port: preset,
    validate_server_cn: preset,
    cryptoapi: preset,
    auth_nocache: preset,
    static_challenge: preset,
    plain_config: preset,
  })
)
export type ExportProvider = z.infer<typeof ExportProvidersSchema>[string]

/** `export/templates`: the export types by class name, and the options each takes. */
export const ExportTemplatesSchema = keyed(
  z.looseObject({ name: z.string(), supportedOptions: z.array(z.string()).catch([]) })
)

/**
 * `export/accounts/<vpnid>`: the certificates of the server's CA by refid, and
 * the users whose name is their common name. The key '' exports no certificate.
 */
export const ExportAccountsSchema = keyed(
  z.looseObject({ description: z.string().catch(''), users: z.array(z.string()).catch([]) })
)

/**
 * `export/download`: the file as base64 when `result` is 'ok' and the export
 * type is known; else the presets' validations by `openvpn_export.<field>`.
 */
export const ExportDownloadSchema = z.looseObject({
  result: z.string(),
  validations: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
  filename: z.string().optional(),
  content: z.string().optional(),
})
