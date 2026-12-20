import { z } from 'zod'
import { phpRecord } from '../common.dto'

// Firewall aliases (AliasController). The spec types none of these answers.

const listed = z.string().catch('')

/**
 * `search_item`: model values as strings; `content` joined by newlines, a user
 * group's gid already its name; `categories_uuid` the categories' uuids. The
 * system aliases (bogons, sshlockout, the interface networks) are keyed by
 * name, not by a uuid.
 */
export const AliasSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: listed,
      name: listed,
      type: listed,
      description: listed,
      content: listed,
      expire: listed,
      current_items: listed,
      last_updated: listed,
      eval_nomatch: listed,
      eval_match: listed,
      in_block_p: listed,
      in_block_b: listed,
      in_pass_p: listed,
      in_pass_b: listed,
      out_block_p: listed,
      out_block_b: listed,
      out_pass_p: listed,
      out_pass_b: listed,
      categories_uuid: z.array(z.string()).catch([]),
    })
  ),
})
export type AliasSearchRow = z.infer<typeof AliasSearchSchema>['rows'][number]

/** `list_categories`: every category, with the number of aliases in it. */
export const AliasCategoriesSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: z.string(),
      color: z.string().catch(''),
      used: z.number().catch(0),
    })
  ),
})

/** `get_table_size`: the entries of all tables, and pf's limit. */
export const TableSizeSchema = z.looseObject({
  size: z.number(),
  used: z.number(),
})

/** `list_countries`: by country code; a country without a region is not offered. */
export const CountriesSchema = phpRecord(
  z.looseObject({ name: z.string(), region: z.string().nullable().catch(null) })
)

/** `list_user_groups`: by gid. */
export const UserGroupsSchema = phpRecord(z.looseObject({ name: z.string(), gid: z.string() }))

/** `list_network_aliases`: the aliases a network group can hold, by name. */
export const NetworkAliasesSchema = phpRecord(
  z.looseObject({ name: z.string(), description: z.string().catch('') })
)

/** `get_geo_ip`: the source, and the state of what was downloaded from it. */
export const GeoipSchema = z.looseObject({
  alias: z.looseObject({
    geoip: z.looseObject({
      url: z.string().catch(''),
      /** Aliases of type GeoIP. */
      usages: z.number().catch(0),
      /** Missing without a firmware mirror. */
      subscription: z.boolean().optional(),
      address_count: z.number().catch(0),
      /** When the vendor made the lists; null before a download. */
      timestamp: z.string().nullable().catch(null),
    }),
  }),
})

/**
 * `import`: all or nothing. `validations` by `<uuid in the file>.<field>`
 * when it imported nothing.
 */
export const AliasImportSchema = z.looseObject({
  status: z.string(),
  new: z.number().catch(0),
  existing: z.number().catch(0),
  validations: z.record(z.string(), z.string()).optional(),
})
