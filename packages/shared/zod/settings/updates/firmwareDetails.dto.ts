import { z } from 'zod'

/**
 * `details/{package}` (POST): `{ details: text }`, or `[]` when the firewall has
 * no text (the PHP leaves the key out of an empty array). Captured as
 * `core-firmware-details.json`. The text is `pkg rquery` output about a package of
 * any repository: untrusted, shown as text only. Null when there is none.
 */
export const FirmwareDetailsSchema = z
  .union([z.object({ details: z.string() }), z.array(z.unknown())])
  .transform((value) => (Array.isArray(value) ? null : value.details))
