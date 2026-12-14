import { z } from 'zod'

/**
 * `changelog/{version}` (POST): `{ status: 'ok', version, html, date }`, or
 * `{ status: 'failure' }` when the firewall has no notes for the version (and
 * for a GET). The date is in English (`December 08, 2026`). Null when there
 * are no notes.
 */
export const FirmwareChangelogSchema = z
  .looseObject({
    status: z.string().optional(),
    version: z.string().optional(),
    html: z.string().optional(),
    date: z.string().optional(),
  })
  .transform((value) =>
    value.status === 'ok' && value.html
      ? { version: value.version ?? '', html: value.html, date: value.date ?? '' }
      : null
  )

export type FirmwareChangelog = NonNullable<z.output<typeof FirmwareChangelogSchema>>
