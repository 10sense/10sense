import { z } from 'zod'

/**
 * A Netstat section (Diagnostics InterfaceController `get_*_statistics`):
 * netstat's libxo answer, or upstream's merge of it, under `statistics`. The
 * spec types none of these: the rest is netstat's, nested as deep as it goes.
 */
export const NetstatSchema = z.looseObject({
  // Required: an answer without it (e.g. `{ message }`) fails, not an empty
  // tree. Upstream's own merges answer `[]` when netstat has nothing.
  statistics: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]),
})
