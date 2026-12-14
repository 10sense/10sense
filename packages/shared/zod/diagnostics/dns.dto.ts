import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

// OPNsense\Diagnostics\Api\DnsDiagnosticsController

const DnsAnswerSetSchema = z.looseObject({
  /** Resource record lines, tab separated: name, TTL, class, type, data. */
  answers: z.array(z.string()),
  query_time: z.string().nullable(),
  server: z.string().nullable(),
})
export type DnsAnswerSetWire = z.infer<typeof DnsAnswerSetSchema>

// `set` runs the query: an answer set per record type that has answers (A,
// AAAA, MX, TXT for a name; PTR for an address), `{}` when none has, or
// `error_message` when the lookup tool failed.
export const DnsResultSchema = SaveResultSchema.extend({
  response: z.record(z.string(), z.union([DnsAnswerSetSchema, z.string()])).nullish(),
})
