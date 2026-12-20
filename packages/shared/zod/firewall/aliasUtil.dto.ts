import { z } from 'zod'

// The pf tables of the aliases (AliasUtilController). The spec types none of these answers.

/** `aliases`: the names of the tables pf holds; null when configd did not answer. */
export const AliasTablesSchema = z.array(z.string()).nullable()

const counter = z.number().optional()

/**
 * `list/{alias}`: a page of the entries, one row per address; `total` counts all that match. pf counts only for tables with
 * counters, and list_table.py leaves out a direction without packets.
 */
export const AliasTableEntriesSchema = z.looseObject({
  total: z.number(),
  rows: z.array(
    z.looseObject({
      ip: z.string(),
      in_block_p: counter,
      in_block_b: counter,
      in_pass_p: counter,
      in_pass_b: counter,
      out_block_p: counter,
      out_block_b: counter,
      out_pass_p: counter,
      out_pass_b: counter,
    })
  ),
})
export type AliasTableEntryRow = z.infer<typeof AliasTableEntriesSchema>['rows'][number]

/**
 * `add`, `delete`, `flush`: "done", else "failed" or "not_an_address";
 * `status_msg` says why, for an alias that does not exist.
 */
export const AliasTableChangeSchema = z.looseObject({
  status: z.string(),
  status_msg: z.string().optional(),
})

/** `find_references`: "ok" and the matching tables; else `status` says why, in English. */
export const AliasReferencesSchema = z.looseObject({
  status: z.string(),
  matches: z.array(z.string()).nullable().optional(),
})
