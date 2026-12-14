import { z } from 'zod'

// OPNsense\Core\Api\FirmwareController::infoAction (GET core/firmware/info).
// Built from the PHP and a count of the lab firewall's answer; there is no
// capture. The firewall runs `pkg update` for it (about 3 s).

/**
 * Every value is a string, but one that is odd (a number, `null`, missing)
 * must not cost the whole list: it reads as empty.
 */
const text = z.union([z.string(), z.number()]).transform(String).catch('')

/**
 * A package or a plugin. The firewall turns every empty value into "N/A", so `locked`
 * and `automatic` are "1" or "N/A", never "0". `tier` can be empty.
 */
const PackageRowSchema = z.object({
  /** Without a name a row cannot be told apart: it is dropped. */
  name: z.string().min(1),
  version: text,
  comment: text,
  /** Already formatted by the firewall (`4.2MiB`), or "N/A". */
  flatsize: text,
  locked: text,
  automatic: text,
  license: text,
  repository: text,
  origin: text,
  provided: text,
  installed: text,
  path: text,
  configured: text,
  tier: text,
})

/** Keeps the rows that parse. One bad row does not hide the others. */
const rowsOf = <T extends z.ZodType>(schema: T) =>
  z.array(z.unknown()).transform((rows) =>
    rows.flatMap((row) => {
      const parsed = schema.safeParse(row)
      return parsed.success ? [parsed.data as z.output<T>] : []
    })
  )

const ChangelogRowSchema = z.object({ series: text, version: text, date: text })

export const FirmwareInfoSchema = z.object({
  product_id: text.optional(),
  product_version: text.optional(),
  /** Installed and available. A package that is in no repository is only installed. */
  package: rowsOf(PackageRowSchema),
  plugin: rowsOf(PackageRowSchema).optional(),
  changelog: rowsOf(ChangelogRowSchema).optional(),
  /**
   * `CORE_*` and `product_*` strings, `product_check` (null), `product_license` ([])
   * and `product_log` (a number). Left as it is for whoever reads a field. `[]` when
   * configd gave nothing.
   */
  product: z
    .union([z.record(z.string(), z.unknown()), z.array(z.unknown()).length(0)])
    .transform((value) => (Array.isArray(value) ? {} : value))
    .catch({})
    .optional(),
})
export type FirmwareInfoResponse = z.infer<typeof FirmwareInfoSchema>

/**
 * `license/{package}`: the text, or `[]` when the package has none (the PHP
 * answers an empty array). The text is the package's own file: untrusted.
 */
export const FirmwareLicenseSchema = z
  .union([z.object({ license: z.string() }), z.array(z.unknown())])
  .transform((value) => (Array.isArray(value) ? null : value.license))
