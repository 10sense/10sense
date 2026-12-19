import { z } from 'zod'

// Network Time (OPNsense\Ntpd\Api\ServiceController): status, gps and meta.
// PHP writes an empty array where an object is meant, so each object is read
// with a fallback.

const text = z.string().catch('')

/** status: one row per peer, as `ntpq -pnw` prints it; `status` is its one-character symbol. */
export const PeerSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      status: text,
      server: text,
      refid: text,
      stratum: text,
      type: text,
      when: text,
      poll: text,
      reach: text,
      delay: text,
      offset: text,
      jitter: text,
    })
  ),
})
export type PeerRow = z.infer<typeof PeerSearchSchema>['rows'][number]

const texts = z.record(z.string(), z.string()).catch({})

/**
 * meta: what the peer table's columns, status symbols and connection types
 * mean, read as `key`, `status` (a symbol's `name` and `description`) and
 * `connectionType`.
 */
export const MetaSchema = z
  .looseObject({
    key: texts,
    symbols: z
      .looseObject({
        status: z.record(z.string(), z.looseObject({ descr: text, status: text })).catch({}),
        connection_type: texts,
      })
      .catch({ status: {}, connection_type: {} }),
  })
  .transform(({ key, symbols }) => ({
    key,
    status: Object.fromEntries(
      Object.entries(symbols.status).map(([symbol, { status, descr }]) => [
        symbol,
        { name: status, description: descr },
      ])
    ),
    connectionType: symbols.connection_type,
  }))
export type NtpMeta = z.infer<typeof MetaSchema>

const optionalText = z.union([z.string(), z.number()]).optional().catch(undefined)
const optionalNumber = z.number().optional().catch(undefined)

/**
 * gps: what the GPS clock reported last, taken from its NMEA sentence. A field
 * the sentence lacks is missing; with no GPS, `gps` is an empty list.
 */
export const GpsSchema = z.looseObject({
  gps: z
    .looseObject({
      /** RMC and GLL: true with a fix. GGA: the fix quality, "0" without a fix. */
      ok: z.union([z.boolean(), z.string(), z.number()]).optional().catch(undefined),
      lat: optionalNumber,
      lat_deg: optionalText,
      lat_min: optionalText,
      lat_dir: optionalText,
      lon: optionalNumber,
      lon_deg: optionalText,
      lon_min: optionalText,
      lon_dir: optionalText,
      alt: optionalText,
      alt_unit: optionalText,
      /** Satellites in use. */
      sat: optionalText,
      gps_satview: optionalText,
    })
    .catch({}),
})
export type GpsFix = z.infer<typeof GpsSchema>['gps']

// /tensense/ntp_servers of the os-10sense plugin, which is not in the spec: the
// legacy services_ntpd.php edits the time servers in a table of its own.

const flag = z.enum(['0', '1'])

/** A time server, addressed by its host. Its options are "0"/"1". */
export const NtpServerSchema = z.object({
  host: z.string(),
  prefer: flag,
  pool: flag,
  iburst: flag,
  noselect: flag,
})
export type NtpServer = z.infer<typeof NtpServerSchema>

export const NtpServerRowsSchema = z.object({ rows: z.array(NtpServerSchema) })

/** get: `{ result: "failed" }` instead, for a server that does not exist. */
export const NtpServerGetSchema = z.object({ server: NtpServerSchema })
