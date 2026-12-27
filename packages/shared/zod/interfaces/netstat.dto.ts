import { z } from 'zod'

/**
 * A Netstat answer (Diagnostics InterfaceController `get_*_statistics`):
 * netstat's libxo output, or upstream's merge of it, under a top level named
 * per command (`netstatTopLevels`). The spec types none of these.
 */
export const NetstatSchema = z.record(z.string(), z.unknown())

/**
 * What is under the top level: netstat's, nested as deep as it goes. Required:
 * an answer without it (e.g. `{ message }`) fails, not an empty tree.
 * Upstream's own merges answer `[]` when netstat has nothing.
 */
export const NetstatEntriesSchema = z.union([
  z.record(z.string(), z.unknown()),
  z.array(z.unknown()),
])
